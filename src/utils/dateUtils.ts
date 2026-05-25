export const getLocalDateString = (date: Date = new Date()): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/**
 * Returns the Friday (YYYY-MM-DD) of the week containing the given date string.
 * Uses Monday-Sunday cycle.
 */
export const getFridayOfCurrentWeek = (dateStr: string): string => {
  const [y, m, d] = dateStr.split("-").map(Number);
  // Using 12:00 to avoid any timezone/DST shift issues during date math
  const date = new Date(y, m - 1, d, 12, 0, 0);
  const day = date.getDay(); // 0 (Sun) to 6 (Sat)
  
  // ISO week logic (Monday=1, ..., Sunday=7)
  const isoDay = day === 0 ? 7 : day;
  
  // Calculate difference to Friday (5)
  const diff = 5 - isoDay;
  
  const friday = new Date(date);
  friday.setDate(date.getDate() + diff);
  
  return getLocalDateString(friday);
};

/**
 * Returns [Friday, Saturday, Sunday] date strings for the week containing the given date string.
 */
export const getWeekendDates = (dateStr: string): string[] => {
  const friStr = getFridayOfCurrentWeek(dateStr);
  const [y, m, d] = friStr.split("-").map(Number);
  const friday = new Date(y, m - 1, d, 12, 0, 0);
  const dates: string[] = [];
  for (let i = 0; i <= 2; i++) {
    const day = new Date(friday);
    day.setDate(friday.getDate() + i);
    dates.push(getLocalDateString(day));
  }
  return dates;
};

/**
 * Determines if a given date string is considered "weekend" in the app context.
 * (Friday after 16:00, Saturday, Sunday).
 * If it's Friday, it also checks the current hour ONLY if the date is actually today.
 */
export const isWeekendDay = (dateStr: string): boolean => {
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(y, m - 1, d, 12, 0, 0);
  const dayOfWeek = date.getDay();
  
  if (dayOfWeek === 0 || dayOfWeek === 6) return true;
  if (dayOfWeek === 5) {
    const todayStr = getLocalDateString(new Date());
    if (dateStr === todayStr) {
      return new Date().getHours() >= 16;
    }
    // If we are looking at a PAST Friday, it was a weekend after 16:00.
    // If we are looking at a FUTURE Friday, it's not weekend yet.
    // However, for simplicity in the diary, we treat any Friday as "can be weekend" 
    // but only show the prompt if it's >= 16:00.
    return dateStr < todayStr || new Date().getHours() >= 16;
  }
  return false;
};
