export function ok<T>(data: T): void {
  console.log(JSON.stringify({ ok: true, data }, null, 2));
}

export function error(code: string, message: string): void {
  console.log(JSON.stringify({ ok: false, error: { code, message } }, null, 2));
  process.exit(1);
}
