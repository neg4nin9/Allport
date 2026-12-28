export function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Se produjo un error. Inténtalo de nuevo.';
}
