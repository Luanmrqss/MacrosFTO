import { getLocalDateString } from "./dateUtils";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { MetabolismAnalysis } from "../services/metabolismService";

interface PDFData {
  historyData: any[];
  targets: any;
  maintenanceCalories: number;
  userName: string;
  totalPeriodDays: number;
  consistency: number;
  metabolismAnalysis?: MetabolismAnalysis | null;
  metabolismEnabled: boolean;
  cycleCount: number;
  lastWeight?: number | null;
  mealMetadata?: any;
}

export const generateWeeklyPDF = async (data: PDFData) => {
  try {
    const todayKey = getLocalDateString();
    const historyExcludingToday = data.historyData.filter((d: any) => d.dateKey !== todayKey);
    const activeDays = historyExcludingToday.filter((d: any) => d.calories > 0);
    
    const avgCalories = activeDays.length > 0 ? Math.round(activeDays.reduce((s:number,d:any)=>s+d.calories,0) / activeDays.length) : 0;
    const avgExercises = activeDays.length > 0 ? Math.round(activeDays.reduce((s:number,d:any)=>s+d.exercises,0) / activeDays.length) : 0;
    
    const avgProtein = activeDays.length > 0 ? Math.round(activeDays.reduce((s:number,d:any)=>s+(d.protein || 0),0) / activeDays.length) : 0;
    const avgCarbs = activeDays.length > 0 ? Math.round(activeDays.reduce((s:number,d:any)=>s+(d.carbs || 0),0) / activeDays.length) : 0;
    const avgFat = activeDays.length > 0 ? Math.round(activeDays.reduce((s:number,d:any)=>s+(d.fat || 0),0) / activeDays.length) : 0;
    
    // Macro ratios (Calorie-based: P=4, C=4, F=9)
    const pCals = avgProtein * 4;
    const cCals = avgCarbs * 4;
    const fCals = avgFat * 9;
    const totalCalsFromMacros = pCals + cCals + fCals;
    
    const pPct = totalCalsFromMacros > 0 ? Math.round((pCals / totalCalsFromMacros) * 100) : 0;
    const cPct = totalCalsFromMacros > 0 ? Math.round((cCals / totalCalsFromMacros) * 100) : 0;
    const fPct = totalCalsFromMacros > 0 ? (100 - pPct - cPct) : 0;

    // Physiological accumulated balance (excluding today)
    const totalBalance = activeDays.reduce((sum: number, d: any) => {
      const dailyBal = d.calories - (data.maintenanceCalories + d.exercises);
      return sum + dailyBal;
    }, 0);

    // Estimated weight change (1 kg fat ≈ 7700 kcal)
    const estimatedWeightChange = totalBalance / 7700;
    const estimatedWeightChangeStr = totalBalance <= 0
      ? `Perda estimada de ≈ ${Math.abs(estimatedWeightChange).toFixed(2)} kg de gordura`
      : `Ganho estimado de ≈ ${estimatedWeightChange.toFixed(2)} kg de gordura`;

    // Consistency highlights
    const activeDaysIncludingToday = data.historyData.filter((d: any) => d.calories > 0);
    const daysOnCalorieTarget = activeDaysIncludingToday.filter((d: any) => {
      const adjustedTarget = data.targets.calories + (d.exercises || 0);
      return Math.abs(d.calories - adjustedTarget) <= adjustedTarget * 0.08;
    }).length;
    const daysOnWaterTarget = data.historyData.filter((d: any) => 
      d.water >= data.targets.water
    ).length;

    // Weight delta string from metabolism engine
    let weightDeltaStr = "Dados Insuficientes";
    if (data.metabolismAnalysis?.weightDeltaKg !== null && data.metabolismAnalysis?.weightDeltaKg !== undefined) {
      const wD = data.metabolismAnalysis.weightDeltaKg;
      weightDeltaStr = (wD > 0 ? "+" : "") + wD.toFixed(2) + " kg";
    }

    const tdeeStr = data.metabolismEnabled
      ? (data.metabolismAnalysis?.estimatedTDEE 
          ? `${data.metabolismAnalysis.estimatedTDEE} kcal/dia (Dinâmico)` 
          : `${data.maintenanceCalories} kcal/dia (Mifflin — Coletando Dados)`)
      : `${data.maintenanceCalories} kcal/dia (Mifflin-St Jeor)`;

    const plateauStr = data.metabolismAnalysis?.plateauDetected ? "Sim (Ajuste Recomendado)" : "Não Detectado";
    const lastWeightStr = data.lastWeight ? `${data.lastWeight.toFixed(1)} kg` : '--';
    const reportDate = getLocalDateString(new Date()).split("-").reverse().join("/");

    // Build Weekly Summary grouping for periods > 7 days
    let weeklySummaryHtml = "";
    if (data.totalPeriodDays > 7) {
      const weeks: any[][] = [];
      const daysCopy = [...data.historyData];
      
      while (daysCopy.length > 0) {
        weeks.push(daysCopy.splice(0, 7));
      }
      
      const weeklySummaries = weeks.map((weekDays, index) => {
        const weekActiveDays = weekDays.filter((d: any) => d.calories > 0);
        const wTotalCalories = weekActiveDays.reduce((s: number, d: any) => s + d.calories, 0);
        const wTotalExercises = weekActiveDays.reduce((s: number, d: any) => s + d.exercises, 0);
        const wTotalWater = weekDays.reduce((s: number, d: any) => s + d.water, 0);
        
        const wAvgCalories = weekActiveDays.length > 0 ? Math.round(wTotalCalories / weekActiveDays.length) : 0;
        const wAvgExercises = weekActiveDays.length > 0 ? Math.round(wTotalExercises / weekActiveDays.length) : 0;
        const wAvgWater = weekDays.length > 0 ? Math.round(wTotalWater / weekDays.length) : 0;
        
        const wBalance = weekActiveDays.reduce((s: number, d: any) => s + (d.calories - (data.maintenanceCalories + d.exercises)), 0);
        
        return {
          weekNumber: index + 1,
          avgCalories: wAvgCalories,
          avgExercises: wAvgExercises,
          avgWater: wAvgWater,
          balance: wBalance,
          activeDaysCount: weekActiveDays.length,
          totalDaysCount: weekDays.length,
        };
      });
      
      weeklySummaryHtml = `
        <h2 class="section-title">Resumo por Semana</h2>
        <table>
          <thead>
            <tr>
              <th>Semana</th>
              <th>Média Consumo</th>
              <th>Média Exercício</th>
              <th>Média Água</th>
              <th>Balanço da Semana</th>
              <th>Dias Registrados</th>
            </tr>
          </thead>
          <tbody>
            ${weeklySummaries.map((w: any) => `
              <tr>
                <td style="font-weight: 600;">Semana ${w.weekNumber}</td>
                <td>${w.avgCalories > 0 ? w.avgCalories + ' kcal' : '-'}</td>
                <td>${w.avgExercises > 0 ? w.avgExercises + ' kcal' : '-'}</td>
                <td>${w.avgWater > 0 ? w.avgWater + ' ml' : '-'}</td>
                <td style="font-weight: 600; color: ${w.balance <= 0 ? '#16A34A' : '#EF4444'}">
                  ${w.activeDaysCount > 0 ? (w.balance > 0 ? '+' : '') + w.balance.toLocaleString() + ' kcal' : '-'}
                </td>
                <td>${w.activeDaysCount} de ${w.totalDaysCount}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
    }

    // Build HTML table rows for daily history
    const rows = data.historyData.map((day: any) => {
      const totalP = day.protein || 0;
      const totalC = day.carbs || 0;
      const totalF = day.fat || 0;
      
      const pCals = totalP * 4;
      const cCals = totalC * 4;
      const fCals = totalF * 9;
      const dayTotalCalsFromMacros = pCals + cCals + fCals;
      
      const dpPct = dayTotalCalsFromMacros > 0 ? Math.round((pCals / dayTotalCalsFromMacros) * 100) : 0;
      const dcPct = dayTotalCalsFromMacros > 0 ? Math.round((cCals / dayTotalCalsFromMacros) * 100) : 0;
      const dfPct = dayTotalCalsFromMacros > 0 ? (100 - dpPct - dcPct) : 0;

      const dayBalance = day.calories - (data.maintenanceCalories + day.exercises);

      return `
      <tr>
        <td style="font-weight: 500;">${day.label}</td>
        <td style="text-align: center;">${day.calories > 0 ? day.calories + ' kcal' : '-'}</td>
        <td>
          ${day.calories > 0 ? `
          <div style="font-size: 11px; display: flex; gap: 8px; justify-content: center;">
            <span style="color: #DB2777; font-weight: 600;">P: ${totalP}g (${dpPct}%)</span>
            <span style="color: #2563EB; font-weight: 600;">C: ${totalC}g (${dcPct}%)</span>
            <span style="color: #D97706; font-weight: 600;">G: ${totalF}g (${dfPct}%)</span>
          </div>` : '<div style="text-align: center; color: #94A3B8;">-</div>'}
        </td>
        <td style="text-align: center;">${day.water > 0 ? day.water + ' ml' : '-'}</td>
        <td style="text-align: center;">${day.exercises > 0 ? day.exercises + ' kcal' : '-'}</td>
        <td style="text-align: center; font-weight: 600; color: ${dayBalance <= 0 ? '#16A34A' : '#EF4444'}">
          ${day.calories > 0 ? (dayBalance > 0 ? '+' : '') + dayBalance.toLocaleString() + ' kcal' : '-'}
        </td>
      </tr>
    `}).join('');

    // Build Detailed History section only if 7 days or less
    let detailSection = '';
    if (data.totalPeriodDays <= 7) {
      const daysWithDetails = data.historyData.filter((d: any) => d.mealsDetail && d.mealsDetail.length > 0);
      if (daysWithDetails.length > 0) {
         detailSection = `
          <div class="detailed-section" style="page-break-before: always; margin-top: 30px;">
            <h2 class="section-title">Anexo Orgânico: Registro Alimentar Detalhado</h2>
         `;
         
         daysWithDetails.forEach((day: any) => {
            detailSection += `
              <div class="day-card">
                <h3 style="margin-top: 0; color: #0F172A; font-size: 15px; border-bottom: 1px solid #E2E8F0; padding-bottom: 6px; margin-bottom: 12px; display: flex; justify-content: space-between;">
                  <span>📅 ${day.dateKey} (${day.label})</span>
                  <span style="color: #2563EB; font-weight: 700;">${day.calories} kcal consumidas</span>
                </h3>
                <div class="meals-list" style="display: block;">
            `;
            
            day.mealsDetail.forEach((meal: any) => {
               const mealNameMap: Record<string, string> = { breakfast: 'Café da Manhã', lunch: 'Almoço', snacks: 'Lanches', dinner: 'Jantar', free_meal: 'Refeição Livre' };
               const mealColorMap: Record<string, string> = { breakfast: '#4ADE80', lunch: '#60A5FA', dinner: '#8FAEEB', snacks: '#FBBF24', free_meal: '#F87171' };
               
               const mealInfo = data.mealMetadata?.[meal.mealKey];
               const mealAlias = mealInfo?.name || mealNameMap[meal.mealKey] || meal.mealKey;
               const mealColor = mealInfo?.color || mealColorMap[meal.mealKey] || '#94A3B8';
               const isFree = meal.mealKey === 'free_meal';
               
               const mealCalories = meal.foods.reduce((s: number, f: any) => s + f.calories, 0);
               
               detailSection += `
                <div style="border: 1px solid ${isFree ? '#FECACA' : '#F1F5F9'}; border-radius: 6px; padding: 10px; background-color: ${isFree ? '#FEF2F2' : '#F8FAFC'}; page-break-inside: avoid; margin-bottom: 12px;">
                  <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px dashed ${isFree ? '#FCA5A5' : '#E2E8F0'}; padding-bottom: 4px; margin-bottom: 6px;">
                    <div style="display: flex; align-items: center; gap: 6px;">
                      <div style="width: 8px; height: 8px; border-radius: 4px; background-color: ${mealColor};"></div>
                      <span style="font-weight: 700; color: ${isFree ? '#B91C1C' : '#334155'}; font-size: 12px; text-transform: uppercase;">${mealAlias}${isFree ? ' 🎁' : ''}</span>
                    </div>
                    <span style="font-size: 11px; font-weight: 600; color: ${isFree ? '#B91C1C' : '#475569'};">${mealCalories} kcal (Isenta)</span>
                  </div>
                  <ul style="margin: 0; padding-left: 0; list-style: none;">
               `;
               
               meal.foods.forEach((food: any) => {
                  const p = food.protein || 0;
                  const c = food.carbs || 0;
                  const f = food.fat || 0;
                  const total = p + c + f;
                  const pp = total > 0 ? Math.round((p/total)*100) : 0;
                  const cp = total > 0 ? Math.round((c/total)*100) : 0;
                  const fp = total > 0 ? (100 - pp - cp) : 0;
                  
                  detailSection += `
                    <li style="font-size: 11px; color: #475569; padding: 4px 0; border-bottom: 1px solid #F1F5F9;">
                      <div style="display: flex; justify-content: space-between;">
                        <span><strong>${food.name}</strong> <span style="color: #94A3B8; font-size: 10px;">(${food.amountGrams}g)</span></span>
                        <span style="font-weight: 600; color: #2563EB;">${food.calories} kcal</span>
                      </div>
                      <div style="font-size: 9px; color: #94A3B8; margin-top: 2px; display: flex; gap: 6px;">
                        <span style="color: #DB2777;">P: ${p}g (${pp}%)</span>
                        <span style="color: #2563EB;">C: ${c}g (${cp}%)</span>
                        <span style="color: #D97706;">G: ${f}g (${fp}%)</span>
                      </div>
                    </li>
                  `;
               });
               detailSection += `</ul></div>`;
            });
            
            detailSection += `</div></div>`;
         });
         detailSection += '</div>';
      }
    } else {
       detailSection = `
        <div style="margin-top: 20px; padding: 12px 16px; background: #EFF6FF; border-left: 4px solid #2563EB; border-radius: 6px; font-size: 12px; color: #1E40AF; page-break-inside: avoid;">
          <strong>Nota de Visualização:</strong> O diário alimentar detalhado de ingredientes é exibido apenas em períodos de até 7 dias para manter a clareza e síntese do documento.
        </div>
       `;
    }

    const htmlString = `
      <html>
        <head>
          <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no" />
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
            
            body {
              font-family: 'Inter', 'Helvetica Neue', Helvetica, Arial, sans-serif;
              padding: 20px;
              color: #0F172A;
              background-color: #F8FAFC;
              font-size: 13px;
              line-height: 1.5;
            }
            .container {
              max-width: 900px;
              margin: 0 auto;
              background: #FFFFFF;
              padding: 35px;
              border-radius: 16px;
              box-shadow: 0 4px 12px rgba(15, 23, 42, 0.04);
            }
            .header-banner {
              background-color: #0F172A;
              color: #FFFFFF;
              padding: 25px 30px;
              border-radius: 12px;
              margin-bottom: 25px;
              display: flex;
              justify-content: space-between;
              align-items: center;
            }
            .header-banner h1 {
              margin: 0;
              font-size: 22px;
              font-weight: 800;
              letter-spacing: -0.5px;
            }
            .subtitle {
              font-size: 11px;
              color: #94A3B8;
              text-transform: uppercase;
              letter-spacing: 1px;
              margin-top: 4px;
              font-weight: 600;
            }
            
            .stats-grid {
              display: grid;
              grid-template-columns: 1fr 1fr;
              gap: 16px;
              margin-bottom: 25px;
            }
            .card {
              background: #FFFFFF;
              border: 1px solid #E2E8F0;
              padding: 18px;
              border-radius: 12px;
              display: flex;
              flex-direction: column;
              justify-content: space-between;
            }
            .card-title {
              font-size: 11px;
              color: #475569;
              text-transform: uppercase;
              font-weight: 700;
              letter-spacing: 0.5px;
              margin-bottom: 12px;
              margin-top: 0;
              border-bottom: 1px solid #F1F5F9;
              padding-bottom: 6px;
            }
            
            .metric {
              display: flex;
              justify-content: space-between;
              align-items: center;
              margin-bottom: 8px;
            }
            .metric:last-child {
              margin-bottom: 0;
            }
            .metric-label {
              font-size: 12px;
              color: #64748B;
            }
            .metric-val {
              font-size: 12px;
              font-weight: 600;
              color: #0F172A;
            }
            .metric-val.green {
              color: #16A34A;
            }
            .metric-val.red {
              color: #EF4444;
            }
            .metric-val.blue {
              color: #2563EB;
            }
            
            .macro-bar-container {
              display: flex;
              height: 10px;
              border-radius: 5px;
              overflow: hidden;
              background-color: #F1F5F9;
              margin-top: 6px;
              margin-bottom: 12px;
            }
            .macro-bar-fill {
              height: 100%;
            }
            .macro-bar-fill.protein {
              background-color: #DB2777;
            }
            .macro-bar-fill.carbs {
              background-color: #2563EB;
            }
            .macro-bar-fill.fat {
              background-color: #D97706;
            }
            
            .macro-legend {
              display: flex;
              justify-content: space-between;
              font-size: 10px;
              margin-top: 4px;
            }
            .macro-legend-item {
              display: flex;
              align-items: center;
              gap: 4px;
              font-weight: 600;
            }
            .macro-dot {
              width: 8px;
              height: 8px;
              border-radius: 4px;
            }
            .macro-dot.protein {
              background-color: #DB2777;
            }
            .macro-dot.carbs {
              background-color: #2563EB;
            }
            .macro-dot.fat {
              background-color: #D97706;
            }
            
            .section-title {
              font-size: 16px;
              color: #0F172A;
              border-bottom: 2px solid #E2E8F0;
              padding-bottom: 6px;
              margin-top: 30px;
              margin-bottom: 15px;
              font-weight: 700;
            }
            
            table {
              width: 100%;
              border-collapse: separate;
              border-spacing: 0;
              font-size: 12px;
              border-radius: 8px;
              border: 1px solid #E2E8F0;
              overflow: hidden;
              margin-bottom: 20px;
            }
            th, td {
              border-bottom: 1px solid #E2E8F0;
              padding: 10px 12px;
              text-align: left;
            }
            th {
              background-color: #F8FAFC;
              color: #475569;
              font-weight: 600;
              font-size: 10px;
              text-transform: uppercase;
              letter-spacing: 0.5px;
            }
            tr:last-child td {
              border-bottom: none;
            }
            
            .progress-bar-bg {
              background-color: #F1F5F9;
              height: 6px;
              border-radius: 3px;
              width: 100%;
              margin-top: 6px;
              overflow: hidden;
            }
            .progress-bar-fill {
              height: 100%;
            }
            
            .day-card {
              margin-bottom: 15px;
              padding: 15px;
              border: 1px solid #E2E8F0;
              border-left: 4px solid #2563EB;
              border-radius: 8px;
              background-color: #FFFFFF;
            }

            .report-footer {
              text-align: center;
              margin-top: 35px;
              padding-top: 20px;
              border-top: 1px dashed #CBD5E1;
              page-break-inside: avoid;
            }

            @media print {
              body {
                background-color: #FFFFFF;
                padding: 0;
              }
              .container {
                box-shadow: none;
                padding: 0;
                max-width: 100%;
              }
              .card, tr, .meals-list > div {
                page-break-inside: avoid;
              }
              h1, h2, h3, h4, h5, h6 {
                page-break-after: avoid;
              }
              .report-footer {
                margin-top: 20px;
                page-break-inside: avoid;
              }
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header-banner">
              <div>
                <h1>Relatório de Progresso e Balanço</h1>
                <div class="subtitle">Paciente: ${data.userName} | Documento Clínico</div>
              </div>
              <div style="text-align: right;">
                <div style="font-size: 10px; font-weight: 700; color: #94A3B8; letter-spacing: 0.5px;">DATA DE GERAÇÃO</div>
                <div style="font-size: 13px; font-weight: 700; color: #3B82F6; margin-top: 2px;">${reportDate}</div>
              </div>
            </div>
            
            <div class="stats-grid">
              <!-- Card 1: Metabolismo Adaptativo (Engine) -->
              <div class="card">
                <h3 class="card-title">Sinais Metabólicos (Engine)</h3>
                
                <div class="metric">
                   <span class="metric-label">Gasto / TDEE de Referência</span>
                   <span class="metric-val blue">${tdeeStr}</span>
                </div>
                <div class="metric">
                   <span class="metric-label">Último Peso Registrado</span>
                   <span class="metric-val">${lastWeightStr}</span>
                </div>
                <div class="metric">
                   <span class="metric-label">Variação de Peso (EMA)</span>
                   <span class="metric-val ${data.metabolismAnalysis && data.metabolismAnalysis.weightDeltaKg && data.metabolismAnalysis.weightDeltaKg <= 0 ? 'green' : ''}">${data.metabolismEnabled ? weightDeltaStr : '--'}</span>
                </div>
                <div class="metric">
                   <span class="metric-label">Estagnação (Platô)</span>
                   <span class="metric-val">${data.metabolismEnabled ? plateauStr : '--'}</span>
                </div>
              </div>

              <!-- Card 2: Balanço Calórico Fisiológico -->
              <div class="card">
                <h3 class="card-title">Balanço Calórico Fisiológico</h3>
                
                <div class="metric">
                   <span class="metric-label">Balanço do Período</span>
                   <span class="metric-val ${totalBalance <= 0 ? 'green' : 'red'}" style="font-size: 14px; font-weight: 800;">
                     ${totalBalance > 0 ? '+' : ''}${totalBalance.toLocaleString()} kcal
                   </span>
                </div>
                <div style="margin-top: 8px; font-size: 11px; line-height: 1.4; color: #475569; background-color: #F8FAFC; padding: 8px 12px; border-radius: 6px; border: 1px solid #E2E8F0;">
                  🎯 <strong>Estimativa Física:</strong><br/>
                  ${estimatedWeightChangeStr}
                </div>
              </div>
              
              <!-- Card 3: Aderência e Metas -->
              <div class="card">
                <h3 class="card-title">Aderência (${data.totalPeriodDays} Dias)</h3>
                
                <div class="metric">
                   <span class="metric-label">Consumo Médio Real</span>
                   <span class="metric-val">${avgCalories > 0 ? avgCalories + ' kcal/dia' : 'Sem dados'}</span>
                </div>
                <div class="metric">
                   <span class="metric-label">Meta Calórica Diária</span>
                   <span class="metric-val">${data.targets.calories} kcal/dia</span>
                </div>
                <div class="metric">
                   <span class="metric-label">Consistência de Registro</span>
                   <span class="metric-val ${data.consistency > 80 ? 'green' : ''}">${data.consistency}%</span>
                </div>
                <div class="progress-bar-bg">
                   <div class="progress-bar-fill" style="width: ${data.consistency}%; background-color: ${data.consistency > 80 ? '#16A34A' : '#F59E0B'};"></div>
                </div>
                
                <div class="metric" style="margin-top: 8px; font-size: 11px; color: #475569;">
                  <span>Meta Calórica Atingida: ${daysOnCalorieTarget}d</span>
                  <span>Meta de Água Batida: ${daysOnWaterTarget}d</span>
                </div>
              </div>
              
              <!-- Card 4: Macronutrientes Médios -->
              <div class="card">
                <h3 class="card-title">Distribuição de Macros Consumidos</h3>
                
                <div class="metric" style="margin-bottom: 4px;">
                  <span class="metric-label">Total Médio Consumido</span>
                  <span class="metric-val" style="font-weight: 700;">${avgProtein + avgCarbs + avgFat}g / dia</span>
                </div>
                
                <div class="macro-bar-container">
                  <div class="macro-bar-fill protein" style="width: ${pPct}%;"></div>
                  <div class="macro-bar-fill carbs" style="width: ${cPct}%;"></div>
                  <div class="macro-bar-fill fat" style="width: ${fPct}%;"></div>
                </div>
                
                <div class="macro-legend">
                  <div class="macro-legend-item">
                    <div class="macro-dot protein"></div>
                    <span style="color: #DB2777;">P: ${avgProtein}g (${pPct}%)</span>
                  </div>
                  <div class="macro-legend-item">
                    <div class="macro-dot carbs"></div>
                    <span style="color: #2563EB;">C: ${avgCarbs}g (${cPct}%)</span>
                  </div>
                  <div class="macro-legend-item">
                    <div class="macro-dot fat"></div>
                    <span style="color: #D97706;">G: ${avgFat}g (${fPct}%)</span>
                  </div>
                </div>
              </div>
            </div>
            
            ${weeklySummaryHtml}
            
            <h2 class="section-title">Histórico Diário Detalhado</h2>
            <table>
              <thead>
                <tr>
                  <th>Data / Dia</th>
                  <th style="text-align: center;">Consumo</th>
                  <th>Distribuição de Macros</th>
                  <th style="text-align: center;">Hidratação</th>
                  <th style="text-align: center;">Exercício</th>
                  <th style="text-align: center;">Balanço Diário Real</th>
                </tr>
              </thead>
            <tbody>
              ${rows}
            </tbody>
          </table>
          
          ${detailSection}
            
            <div class="report-footer">
              <p style="margin: 0; font-size: 10px; color: #94A3B8; text-transform: uppercase; letter-spacing: 1px; font-weight: 600;">Gerado Automaticamente por MacrosFTO</p>
              <p style="margin: 4px 0 0; font-size: 9px; color: #CBD5E1;">Este relatório é uma compilação de dados inseridos pelo usuário. A estimativa metabólica é baseada em modelos matemáticos e não substitui avaliação clínica médica ou nutricional.</p>
            </div>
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
