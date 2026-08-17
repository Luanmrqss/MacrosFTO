import { db } from '../client';
import * as schema from '../schema';
import { eq, desc } from 'drizzle-orm';

export interface FastingLog {
  id: string;
  protocol: string;
  targetHours: number;
  startTime: string;
  endTime?: string | null;
  status: 'active' | 'completed' | 'cancelled';
  notes?: string | null;
  createdAt?: string | null;
}

export class FastingService {
  /**
   * Obtém o jejum atualmente ativo, se houver.
   */
  static async getActiveFast(): Promise<FastingLog | null> {
    try {
      const results = await db
        .select()
        .from(schema.fastingLogs)
        .where(eq(schema.fastingLogs.status, 'active'))
        .orderBy(desc(schema.fastingLogs.startTime))
        .limit(1);

      if (results.length === 0) return null;
      const item = results[0];
      return {
        ...item,
        status: item.status as 'active' | 'completed' | 'cancelled',
      };
    } catch (error) {
      console.error('Erro ao buscar jejum ativo:', error);
      return null;
    }
  }

  /**
   * Inicia um novo jejum. Cancela qualquer outro jejum que estivesse ativo.
   */
  static async startFast(
    protocol: string,
    targetHours: number,
    startTimeIso?: string
  ): Promise<FastingLog> {
    const startTime = startTimeIso || new Date().toISOString();
    const id = `fast_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    // Cancelar jejuns ativos anteriores por segurança
    const currentActive = await this.getActiveFast();
    if (currentActive) {
      await this.cancelFast(currentActive.id);
    }

    const newFast: FastingLog = {
      id,
      protocol,
      targetHours,
      startTime,
      status: 'active',
    };

    await db.insert(schema.fastingLogs).values({
      id: newFast.id,
      protocol: newFast.protocol,
      targetHours: newFast.targetHours,
      startTime: newFast.startTime,
      status: 'active',
    });

    return newFast;
  }

  /**
   * Finaliza um jejum ativo marcando como concluído.
   */
  static async finishFast(id: string, endTimeIso?: string, notes?: string): Promise<void> {
    const endTime = endTimeIso || new Date().toISOString();
    await db
      .update(schema.fastingLogs)
      .set({
        status: 'completed',
        endTime,
        notes: notes || null,
      })
      .where(eq(schema.fastingLogs.id, id));
  }

  /**
   * Cancela um jejum ativo.
   */
  static async cancelFast(id: string): Promise<void> {
    const endTime = new Date().toISOString();
    await db
      .update(schema.fastingLogs)
      .set({
        status: 'cancelled',
        endTime,
      })
      .where(eq(schema.fastingLogs.id, id));
  }

  /**
   * Ajusta o horário de início de um jejum.
   */
  static async updateFastStartTime(id: string, newStartTimeIso: string): Promise<void> {
    await db
      .update(schema.fastingLogs)
      .set({
        startTime: newStartTimeIso,
      })
      .where(eq(schema.fastingLogs.id, id));
  }

  /**
   * Ajusta o protocolo e meta de horas de um jejum ativo.
   */
  static async updateFastProtocol(id: string, protocol: string, targetHours: number): Promise<void> {
    await db
      .update(schema.fastingLogs)
      .set({
        protocol,
        targetHours,
      })
      .where(eq(schema.fastingLogs.id, id));
  }

  /**
   * Retorna o histórico de jejuns (concluídos ou cancelados).
   */
  static async getFastingHistory(limit = 20): Promise<FastingLog[]> {
    try {
      const results = await db
        .select()
        .from(schema.fastingLogs)
        .where(eq(schema.fastingLogs.status, 'completed'))
        .orderBy(desc(schema.fastingLogs.startTime))
        .limit(limit);

      return results.map((item) => ({
        ...item,
        status: item.status as 'active' | 'completed' | 'cancelled',
      }));
    } catch (error) {
      console.error('Erro ao buscar histórico de jejum:', error);
      return [];
    }
  }

  /**
   * Obtém a configuração se o módulo de jejum está ativado.
   */
  static async isFastingEnabled(): Promise<boolean> {
    try {
      const results = await db
        .select()
        .from(schema.userSettings)
        .where(eq(schema.userSettings.key, 'fasting_enabled'))
        .limit(1);

      if (results.length === 0) return false;
      return results[0].value === 'true';
    } catch (error) {
      return false;
    }
  }

  /**
   * Salva a configuração de ativação do módulo de jejum.
   */
  static async setFastingEnabled(enabled: boolean): Promise<void> {
    const val = enabled ? 'true' : 'false';
    await db
      .insert(schema.userSettings)
      .values({ key: 'fasting_enabled', value: val })
      .onConflictDoUpdate({
        target: schema.userSettings.key,
        set: { value: val },
      });
  }

  /**
   * Obtém o protocolo de jejum padrão pré-selecionado pelo usuário.
   */
  static async getDefaultProtocol(): Promise<string> {
    try {
      const results = await db
        .select()
        .from(schema.userSettings)
        .where(eq(schema.userSettings.key, 'fasting_default_protocol'))
        .limit(1);

      if (results.length === 0) return '16:8';
      return results[0].value;
    } catch (error) {
      return '16:8';
    }
  }

  /**
   * Salva o protocolo de jejum padrão.
   */
  static async setDefaultProtocol(protocol: string): Promise<void> {
    await db
      .insert(schema.userSettings)
      .values({ key: 'fasting_default_protocol', value: protocol })
      .onConflictDoUpdate({
        target: schema.userSettings.key,
        set: { value: protocol },
      });
  }
}
