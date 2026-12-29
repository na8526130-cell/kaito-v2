export function isGasRuntime(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean((window as unknown as { google?: { script?: { run?: unknown } } }).google?.script?.run)
  );
}
