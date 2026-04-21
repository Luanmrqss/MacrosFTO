import { getLocalDateString } from "./dateUtils";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { MetabolismAnalysis } from "../services/metabolismService";

interface PDFData {
  historyData: any[];
  targets: any;
  userName: string;
  totalPeriodDays: number;
  consistency: number;
  metabolismAnalysis?: MetabolismAnalysis | null;
  metabolismEnabled: boolean;
  cycleCount: number;
  lastWeight?: number | null;
}

export const generateWeeklyPDF = async (data: PDFData) => {
  try {
    const activeDays = data.historyData.filter((d: any) => d.calories > 0);
    const avgCalories = activeDays.length > 0 ? Math.round(activeDays.reduce((s:number,d:any)=>s+d.calories,0) / activeDays.length) : 0;
    const avgExercises = activeDays.length > 0 ? Math.round(activeDays.reduce((s:number,d:any)=>s+d.exercises,0) / activeDays.length) : 0;
    
    // Calculate net weight change if available
    let weightDeltaStr = "Dados Insuficientes";
    if (data.metabolismAnalysis?.weightDeltaKg !== null && data.metabolismAnalysis?.weightDeltaKg !== undefined) {
      const wD = data.metabolismAnalysis.weightDeltaKg;
      weightDeltaStr = (wD > 0 ? "+" : "") + wD.toFixed(2) + " kg";
    }

    const tdeeStr = data.metabolismAnalysis?.estimatedTDEE 
      ? data.metabolismAnalysis.estimatedTDEE + " kcal/dia"
      : "Coletando Dados...";

    const plateauStr = data.metabolismAnalysis?.plateauDetected ? "Sim (Ajuste Recomendado)" : "Não Detectado";
    const lastWeightStr = data.lastWeight ? `${data.lastWeight.toFixed(1)} kg` : '--';

    // Build HTML table rows
    const rows = data.historyData.map((day: any) => `
      <tr>
        <td>${day.label}</td>
        <td>${day.calories} kcal</td>
        <td>${day.water} ml</td>
        <td>${day.exercises} kcal</td>
        <td style="color: ${day.calories > (data.targets.calories + day.exercises) ? '#EF4444' : '#22C55E'}">
          ${day.calories > 0 ? (day.calories - (data.targets.calories + day.exercises) > 0 ? '+' : '') + (day.calories - (data.targets.calories + day.exercises)) : '-'}
        </td>
      </tr>
    `).join('');

    // Build Detailed History section only if 7 days or less
    let detailSection = '';
    if (data.totalPeriodDays <= 7) {
      const daysWithDetails = data.historyData.filter((d: any) => d.mealsDetail && d.mealsDetail.length > 0);
      if (daysWithDetails.length > 0) {
         detailSection = '<div class="detailed-section" style="page-break-before: always; margin-top: 40px;"><h2 class="section-title">Anexo Orgânico: Registro Alimentar (Período Curto)</h2>';
         daysWithDetails.forEach((day: any) => {
            detailSection += `<div class="day-card" style="margin-bottom: 20px; padding: 15px; border: 1px solid #E2E8F0; border-left: 4px solid #3B82F6; border-radius: 6px; background-color: #F8FAFC;">
              <h3 style="margin-top: 0; color: #1E293B; font-size: 16px;">${day.dateKey} - ${day.label} <span style="font-size: 14px; font-weight: normal; color: #64748B;">(${day.calories} kcal)</span></h3>
              <div class="meals-list" style="margin-left: 10px;">`;
            
            day.mealsDetail.forEach((meal: any) => {
               const mealNameMap: Record<string, string> = { breakfast: 'Café da Manhã', lunch: 'Almoço', snack: 'Lanche', dinner: 'Jantar' };
               const mealAlias = mealNameMap[meal.mealKey] || meal.mealKey;
               
               detailSection += `<h4 style="margin-bottom: 5px; color: #334155; font-size: 14px;">${mealAlias}</h4><ul style="margin-top: 5px; margin-bottom: 15px; list-style-type: none; padding-left: 0;">`;
               meal.foods.forEach((food: any) => {
                  detailSection += `<li style="font-size: 12px; color: #475569; padding: 2px 0; border-bottom: 1px solid #E2E8F0;">
                     <strong>${food.name}</strong> — <span style="color: #64748B;">${food.amountGrams}g</span>
                     <span style="float: right; font-weight: 500; color: #3B82F6;">${food.calories} kcal</span>
                  </li>`;
               });
               detailSection += `</ul>`;
            });
            
            detailSection += `</div></div>`;
         });
         detailSection += '</div>';
      }
    } else {
       detailSection = `<div style="margin-top: 30px; padding: 15px; background: #FFF8F1; border-left: 4px solid #F97316; border-radius: 6px;">
         <p style="margin: 0; font-size: 12px; color: #9A3412;">
           <strong>Nota:</strong> O diário detalhado de refeições é suprimido em relatórios maiores que 7 dias para facilitar a leitura.
         </p>
       </div>`;
    }

    const htmlString = `
      <html>
        <head>
          <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no" />
          <style>
            body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; padding: 30px; color: #0F172A; background-color: #FFFFFF; font-size: 14px; }
            .header-banner { background-color: #0F172A; color: #FFFFFF; padding: 25px; border-radius: 8px; margin-bottom: 30px; }
            h1 { margin: 0; font-size: 24px; font-weight: 600; letter-spacing: -0.5px; }
            .subtitle { font-size: 12px; color: #94A3B8; text-transform: uppercase; letter-spacing: 1px; margin-top: 5px; }
            
            .stats-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 30px; }
            .card { background: #F8FAFC; border: 1px solid #E2E8F0; padding: 20px; border-radius: 8px; }
            .card-title { font-size: 11px; color: #64748B; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px; margin-bottom: 10px; margin-top: 0; }
            
            .metric { margin-bottom: 15px; }
            .metric:last-child { margin-bottom: 0; }
            .metric-label { font-size: 12px; color: #475569; display: block; margin-bottom: 4px; }
            .metric-val { font-size: 18px; font-weight: 600; color: #0F172A; }
            .metric-val.green { color: #16A34A; }
            .metric-val.blue { color: #2563EB; }
            
            .section-title { font-size: 18px; color: #0F172A; border-bottom: 2px solid #E2E8F0; padding-bottom: 8px; margin-bottom: 20px; margin-top: 40px; }
            
            table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 13px; }
            th, td { border-bottom: 1px solid #E2E8F0; padding: 12px 8px; text-align: left; }
            th { background-color: #F1F5F9; color: #475569; font-weight: 600; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; }
            tr:nth-child(even) { background-color: #F8FAFC; }
            
            .progress-bar-bg { background-color: #E2E8F0; height: 6px; border-radius: 3px; width: 100%; margin-top: 6px; overflow: hidden; }
            .progress-bar-fill { background-color: #3B82F6; height: 100%; }
          </style>
        </head>
        <body>
          <div class="header-banner">
            <h1>Relatório Metabólico e Aderência</h1>
            <div class="subtitle">Paciente: ${data.userName} | Documento Oficial</div>
          </div>
          
          <div class="stats-grid">
            <!-- Análise Metabólica (Engine) -->
            <div class="card">
              <h3 class="card-title">Sinais Metabólicos (Engine Automática)</h3>
              
              <div class="metric">
                 <span class="metric-label">Gasto Energético / TDEE Estimado</span>
                 <span class="metric-val blue">${data.metabolismEnabled ? tdeeStr : 'Engine Desligada'}</span>
              </div>
              <div class="metric">
                 <span class="metric-label">Último Peso Registrado</span>
                 <span class="metric-val">${lastWeightStr}</span>
              </div>
              <div class="metric">
                 <span class="metric-label">Variação de Peso (Tendência Analítica EMA)</span>
                 <span class="metric-val ${data.metabolismAnalysis && data.metabolismAnalysis.weightDeltaKg && data.metabolismAnalysis.weightDeltaKg <= 0 ? 'green' : ''}">${data.metabolismEnabled ? weightDeltaStr : '--'}</span>
              </div>
              <div class="metric">
                 <span class="metric-label">Estagnação Detectada?</span>
                 <span class="metric-val">${data.metabolismEnabled ? plateauStr : '--'}</span>
              </div>
            </div>

            <!-- Dados de Consulta e Aderência -->
            <div class="card">
              <h3 class="card-title">Balanço e Aderência (${data.totalPeriodDays} Dias)</h3>
              
              <div class="metric">
                 <span class="metric-label">Meta Calórica Atual</span>
                 <span class="metric-val">${data.targets.calories} kcal/dia</span>
              </div>
              <div class="metric">
                 <span class="metric-label">Consumo Médio Real</span>
                 <span class="metric-val">${avgCalories > 0 ? avgCalories + ' kcal/dia' : 'Sem dados suficientes'}</span>
              </div>
              <div class="metric" style="margin-top: 15px;">
                 <span class="metric-label">Consistência (Dias com registro ativo)</span>
                 <div style="display: flex; align-items: center; justify-content: space-between;">
                    <span class="metric-val ${data.consistency > 80 ? 'green' : ''}">${data.consistency}%</span>
                 </div>
                 <div class="progress-bar-bg">
                    <div class="progress-bar-fill" style="width: ${data.consistency}%; background-color: ${data.consistency > 80 ? '#16A34A' : '#F59E0B'};"></div>
                 </div>
              </div>
            </div>
          </div>
          
          <h2 class="section-title">Histórico Diário</h2>
          <table>
            <thead>
              <tr>
                <th>Data</th>
                <th>Consumo (kcal)</th>
                <th>Hidratação (ml)</th>
                <th>Exercício (kcal)</th>
                <th>Balanço Líquido do Dia</th>
              </tr>
            </thead>
            <tbody>
              ${rows}
            </tbody>
          </table>
          
          ${detailSection}
          
          <div style="text-align: center; margin-top: 50px; padding-top: 20px; border-top: 1px dashed #CBD5E1;">
            <p style="margin: 0; font-size: 11px; color: #94A3B8; text-transform: uppercase; letter-spacing: 1px;">Gerado Automaticamente por MacrosFTO</p>
            <p style="margin: 4px 0 0; font-size: 10px; color: #CBD5E1;">A precisão dos dados metabólicos depende do preenchimento regular de peso nas últimas 3 semanas.</p>
          </div>
        </body>
      </html>
    `;

    const { uri } = await Print.printToFileAsync({ html: htmlString });
    
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri);
    }
  } catch (error) {
    console.error("PDF Generation error:", error);
    throw error;
  }
};
