/**
 * Translates common Supabase/auth error messages to Russian.
 */
const errorMap: Record<string, string> = {
  "Invalid login credentials": "Неверный email или пароль",
  "Email not confirmed": "Email не подтверждён",
  "User already registered": "Пользователь с таким email уже зарегистрирован",
  "Signup requires a valid password": "Введите корректный пароль",
  "Password should be at least 6 characters": "Пароль должен быть не менее 6 символов",
  "Token has expired or is invalid": "Код истёк или недействителен",
  "Email rate limit exceeded": "Слишком много попыток, попробуйте позже",
  "For security purposes, you can only request this after": "Слишком частые запросы, подождите немного",
  "new row violates row-level security policy": "Нет прав для выполнения операции",
  "duplicate key value violates unique constraint": "Такая запись уже существует",
  "JWT expired": "Сессия истекла, войдите снова",
  "Auth session missing": "Сессия не найдена, войдите снова",
};

export function translateError(message: string): string {
  if (!message) return "Произошла ошибка";
  
  // Direct match
  if (errorMap[message]) return errorMap[message];
  
  // Partial match
  for (const [key, value] of Object.entries(errorMap)) {
    if (message.toLowerCase().includes(key.toLowerCase())) return value;
  }
  
  // If it's already in Cyrillic, return as-is
  if (/[а-яА-ЯёЁ]/.test(message)) return message;
  
  return "Произошла ошибка. Попробуйте ещё раз";
}
