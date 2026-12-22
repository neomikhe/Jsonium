// Un worker cargado por URL ignora la CSP de la página; arrancado desde un blob, la hereda
export function spawnWorker(url: string): Worker {
  const target = new URL(url, self.location.origin).href;
  const bootstrap = new Blob([`import ${JSON.stringify(target)};`], { type: 'text/javascript' });
  return new Worker(URL.createObjectURL(bootstrap), { type: 'module' });
}
