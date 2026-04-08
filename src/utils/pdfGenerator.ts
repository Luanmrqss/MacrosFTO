import { getLocalDateString } from "./dateUtils";
import { MealMetadata, Meals } from "../context/MacrosContext";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";

interface PDFData {
  historyData: any[];
  targets: any;
  userName: string;
  totalPeriodDays: number;
}

export const generateWeeklyPDF = async (data: PDFData) => {
  try {
    const activeDays = data.historyData.filter(d => d.calories > 0);
    const avgCalories = activeDays.length > 0 ? Math.round(activeDays.reduce((s,d)=>s+d.calories,0) / activeDays.length) : 0;
    const avgExercises = activeDays.length > 0 ? Math.round(activeDays.reduce((s,d)=>s+d.exercises,0) / activeDays.length) : 0;
    
    // Build HTML table rows
    const rows = data.historyData.map(day => `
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

    // Build Detailed History section
    let detailSection = '';
    const daysWithDetails = data.historyData.filter(d => d.mealsDetail && d.mealsDetail.length > 0);
    if (daysWithDetails.length > 0) {
       detailSection = '<div class="detailed-section" style="page-break-before: always; margin-top: 40px;"><h2>Alimentação Detalhada por Dia</h2>';
       daysWithDetails.forEach(day => {
          detailSection += `<div class="day-card" style="margin-bottom: 20px; padding: 15px; border: 1px solid #ddd; border-left: 4px solid #8FAEEB; border-radius: 6px;">
            <h3 style="margin-top: 0; color: #444;">${day.dateKey} - ${day.label} <span style="font-size: 14px; font-weight: normal; color: #666;">(${day.calories} kcal)</span></h3>
            <div class="meals-list" style="margin-left: 10px;">`;
          
          day.mealsDetail.forEach((meal: any) => {
             const mealNameMap: Record<string, string> = { breakfast: 'Café da Manhã', lunch: 'Almoço', snack: 'Lanche', dinner: 'Jantar' };
             const mealAlias = mealNameMap[meal.mealKey] || meal.mealKey;
             
             detailSection += `<h4 style="margin-bottom: 5px; color: #555;">${mealAlias}</h4><ul style="margin-top: 5px; margin-bottom: 15px;">`;
             meal.foods.forEach((food: any) => {
                detailSection += `<li><strong>${food.name}</strong> — ${food.amountGrams}g (<span style="color: #666;">${food.calories} kcal</span>)</li>`;
             });
             detailSection += `</ul>`;
          });
          
          detailSection += `</div></div>`;
       });
       detailSection += '</div>';
    }

    const htmlString = `
      <html>
        <head>
          <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no" />
          <style>
            body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; padding: 20px; color: #333; }
            h1 { color: #8FAEEB; text-align: center; }
            .header-info { display: flex; justify-content: space-between; margin-bottom: 20px; padding-bottom: 10px; border-bottom: 2px solid #EEE; }
            .summary { background: #f8fafc; padding: 15px; border-radius: 8px; margin-bottom: 20px; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #ddd; padding: 10px; text-align: left; }
            th { background-color: #8FAEEB; color: white; }
          </style>
        </head>
        <body>
          <h1>Relatório MacrosFTO</h1>
          <div class="header-info">
            <div>
              <strong>Usuário:</strong> ${data.userName}<br/>
              <strong>Período:</strong> Últimos ${data.totalPeriodDays} dias
            </div>
            <div>
              <strong>Meta Diária:</strong> ${data.targets.calories} kcal<br/>
              <strong>Meta Água:</strong> ${data.targets.water} ml
            </div>
          </div>
          
          <div class="summary">
            <h3>Resumo Geral</h3>
            <p><strong>Média de Calorias Consumidas:</strong> ${avgCalories} kcal/dia</p>
            <p><strong>Média de Gasto em Exercícios:</strong> ${avgExercises} kcal/dia</p>
            <p><strong>Dias Registrados no Período:</strong> ${activeDays.length} dias</p>
          </div>

          <table>
            <thead>
              <tr>
                <th>Data</th>
                <th>Calorias</th>
                <th>Água</th>
                <th>Gasto com Exerc.</th>
                <th>Balanço</th>
              </tr>
            </thead>
            <tbody>
              ${rows}
            </tbody>
          </table>
          
          ${detailSection}
          
          <p style="text-align: center; margin-top: 40px; font-size: 12px; color: #888;">
            Gerado por MacrosFTO (IA Powered)
          </p>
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
