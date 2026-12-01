// Lectura segura de errores (Firebase lanza FirebaseError, que trae `message` y `code`).
export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

export const errorCode = (error: unknown) =>
  typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code: unknown }).code)
    : '';
