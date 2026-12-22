import { createContext, useContext } from 'react';
import type { JsonKind } from '../core/types';
import type { LossKind } from '../core/convert';
import type { PaneMode } from './pane-mode';
import type { Theme } from './use-theme';
import type { FailureCode } from '../core/failure';
import type { RepairKind } from '../core/repair';
import type { SearchWhere } from '../core/search';
import type { ShareFailure } from './share-url';
import type { DiffView } from './use-diff';
import type { QueryLanguage } from './use-query';

export type Locale = 'es' | 'en';

export interface Messages {
  locale: Locale;
  tagline: string;
  oversize: (limit: string) => string;

  documentActions: string;
  format: string;
  minify: string;
  sortKeys: string;
  escape: string;
  escapeHint: string;
  unescape: string;
  unescapeHint: string;
  shareLink: string;
  shareLinkHint: string;
  shortcut: (key: string) => string;

  dropFile: string;
  dropHint: string;
  openAnother: string;
  dropCompare: string;
  dropSchema: string;
  mockFromSchema: string;
  accordingTo: (name: string) => string;

  recentDocuments: string;
  forget: (name: string) => string;
  clearSaved: string;

  size: string;
  parse: string;
  nodes: string;
  depth: string;
  scan: string;
  computeStats: string;
  types: string;
  branchSizes: string;
  kind: Record<JsonKind, string>;

  documentView: string;
  mode: Record<PaneMode, string>;
  parsing: (name: string) => string;
  parseFailed: (name: string, error: string) => string;

  searchPlaceholder: string;
  searchLabel: string;
  searching: (query: string) => string;
  noMatchesFor: (query: string) => string;
  matches: (count: string) => string;
  searchResults: string;
  matchedIn: Record<SearchWhere, string>;
  copyPathTitle: string;
  limitReached: string;
  inTime: (time: string) => string;

  treeLabel: string;
  expand: string;
  collapse: string;
  showInEditor: string;
  showInTree: string;
  hiddenSiblings: (count: string) => string;
  path: string;
  value: string;

  versus: (name: string) => string;
  matchArraysBy: string;
  byIndex: string;
  diffLayout: string;
  diffView: Record<DiffView, string>;
  exportDiff: string;
  remove: string;
  comparing: string;
  documentsEqual: string;
  changesLabel: string;
  changeKind: Record<'added' | 'removed' | 'changed', string>;

  converting: string;
  copy: string;
  download: string;
  howMany: string;
  lossTitle: string;
  truncatedPreview: (chars: string) => string;
  loss: Record<LossKind, string>;

  queryLanguage: string;
  queryPlaceholder: Record<QueryLanguage, string>;
  queryLabel: Record<QueryLanguage, string>;
  examples: string;
  querying: string;
  noMatches: string;
  queryResults: string;
  noOutput: string;
  outputTruncated: string;

  against: (name: string) => string;
  validating: string;
  documentValid: string;
  violations: (count: string) => string;
  violationsLabel: string;
  uncheckedKeywords: (keywords: string) => string;
  rule: Record<string, string>;

  failure: Record<FailureCode, string>;

  repair: string;
  repairApplied: string;
  repairKind: Record<RepairKind, string>;

  clipboardBlocked: string;
  storageUnavailable: string;
  pathCopied: string;
  valueCopied: string;
  conversionCopied: string;
  resultCopied: string;
  linkCopied: string;
  shareFailure: Record<ShareFailure, string>;
  language: string;
  switchLanguage: string;
  themeName: Record<Theme, string>;
  switchTheme: (next: string) => string;
  sharedName: string;
  pastedName: string;
}

const ES: Messages = {
  locale: 'es',
  tagline: 'Banco de trabajo JSON local. Cero red.',
  oversize: (limit) =>
    `El editor y el guardado automático se desactivan por encima de ${limit}: mantener tanto texto en el hilo principal congelaría la interfaz. Navega el documento con el árbol.`,

  documentActions: 'Acciones del documento',
  format: 'Formatear',
  minify: 'Minificar',
  sortKeys: 'Ordenar claves',
  escape: 'Escapar',
  escapeHint: 'Convierte el documento en una cadena JSON',
  unescape: 'Desescapar',
  unescapeHint: 'Recupera el documento guardado dentro de una cadena JSON',
  shareLink: 'Compartir enlace',
  shareLinkHint: 'El enlace contiene el documento entero: quien lo tenga podrá leerlo',
  shortcut: (key) => `Ctrl/Cmd + Shift + ${key}`,

  dropFile: 'Suelta un archivo JSON',
  dropHint: 'o pulsa para elegirlo. Nada sale de tu equipo.',
  openAnother: 'Abrir otro documento',
  dropCompare: 'Suelta el documento con el que comparar',
  dropSchema: 'Suelta un JSON Schema para validar',
  mockFromSchema: 'Usar un JSON Schema',
  accordingTo: (name) => `según ${name}`,

  recentDocuments: 'Documentos recientes',
  forget: (name) => `Olvidar ${name}`,
  clearSaved: 'Borrar guardados',

  size: 'tamaño',
  parse: 'parse',
  nodes: 'nodos',
  depth: 'profundidad',
  scan: 'scan',
  computeStats: 'Calcular estadísticas',
  types: 'Tipos',
  branchSizes: 'Tamaño por rama',
  kind: {
    object: 'objetos',
    array: 'arrays',
    string: 'cadenas',
    number: 'números',
    boolean: 'booleanos',
    null: 'nulos',
  },

  documentView: 'Vista del documento',
  mode: {
    tree: 'Árbol',
    query: 'Consultar',
    diff: 'Diff',
    convert: 'Convertir',
    validate: 'Validar',
  },
  parsing: (name) => `Parseando ${name}...`,
  parseFailed: (name, error) => `No se pudo parsear ${name}: ${error}`,

  searchPlaceholder: 'Buscar por clave, valor o ruta ($.users[0])',
  searchLabel: 'Buscar en el documento',
  searching: (query) => `Buscando ${query}...`,
  noMatchesFor: (query) => `Sin coincidencias para ${query}`,
  matches: (count) => `${count} coincidencias`,
  searchResults: 'Resultados de la búsqueda',
  matchedIn: { key: 'clave', value: 'valor', path: 'ruta' },
  copyPathTitle: 'Copiar ruta',
  limitReached: 'límite alcanzado',
  inTime: (time) => `en ${time}`,

  treeLabel: 'Árbol del documento',
  expand: 'Expandir',
  collapse: 'Contraer',
  showInEditor: 'Mostrar en el editor',
  showInTree: 'Mostrar en el árbol',
  hiddenSiblings: (count) => `${count} más`,
  path: 'ruta',
  value: 'valor',

  versus: (name) => `vs ${name}`,
  matchArraysBy: 'emparejar arrays por',
  byIndex: 'índice',
  diffLayout: 'Presentación de los cambios',
  diffView: { list: 'Lista', split: 'En paralelo' },
  exportDiff: 'Exportar',
  remove: 'Quitar',
  comparing: 'Comparando...',
  documentsEqual: 'Los dos documentos son iguales.',
  changesLabel: 'Cambios entre documentos',
  changeKind: { added: 'alta', removed: 'baja', changed: 'cambio' },

  converting: 'Convirtiendo...',
  copy: 'Copiar',
  download: 'Descargar',
  howMany: 'cuántos',
  lossTitle: 'Revisa el resultado',
  truncatedPreview: (chars) =>
    `Se muestran los primeros ${chars} caracteres. Copiar entrega el texto completo.`,
  loss: {
    tomlRootNotTable: 'TOML exige un objeto en la raíz',
    tomlNullDropped: 'TOML no tiene null: la clave se pierde',
    csvRootNotRowArray: 'CSV necesita un array de filas en la raíz',
    csvRowNotObject: 'Cada fila debe ser un objeto',
    csvNestedValue: 'Un valor anidado se guarda como texto JSON y vuelve como cadena',
    csvFormula: 'Excel y Google Sheets ejecutan esta celda como una fórmula',
    csvRaggedRows: 'Las filas no comparten claves: habrá celdas vacías',
    csvTypesLost: 'CSV es texto: números y booleanos vuelven como cadenas',
    mockRuleUnmet: 'El valor generado no cumple alguna regla del esquema',
    schemaTruncated: 'El documento es demasiado profundo o variado: el resultado está incompleto',
  },

  queryLanguage: 'Lenguaje de consulta',
  queryPlaceholder: {
    jsonpath: 'Consulta JSONPath, por ejemplo $..price',
    jq: 'Programa jq, por ejemplo .users | map(.name)',
  },
  queryLabel: { jsonpath: 'Consulta JSONPath', jq: 'Programa jq' },
  examples: 'ejemplos',
  querying: 'Consultando...',
  noMatches: 'Sin coincidencias.',
  queryResults: 'Resultados de la consulta',
  noOutput: 'El programa no produce ningún resultado.',
  outputTruncated: 'La salida es demasiado grande y está recortada, también al copiar o descargar.',

  against: (name) => `contra ${name}`,
  validating: 'Validando...',
  documentValid: 'El documento cumple el esquema.',
  violations: (count) => `${count} incumplimientos`,
  violationsLabel: 'Incumplimientos del esquema',
  uncheckedKeywords: (keywords) => `El esquema usa reglas que no se comprueban: ${keywords}`,
  rule: {
    schema: 'el esquema debe ser un objeto',
    forbidden: 'el esquema no admite ningún valor aquí',
    type: 'tipo incorrecto',
    enum: 'el valor no está entre los permitidos',
    const: 'el valor no coincide con const',
    required: 'falta la clave',
    additionalProperties: 'clave no permitida',
    minimum: 'menor que el mínimo',
    maximum: 'mayor que el máximo',
    exclusiveMinimum: 'no supera el mínimo exclusivo',
    exclusiveMaximum: 'no baja del máximo exclusivo',
    multipleOf: 'no es múltiplo',
    minLength: 'más corta que el mínimo',
    maxLength: 'más larga que el máximo',
    pattern: 'no cumple el patrón',
    minItems: 'tiene menos elementos de los exigidos',
    maxItems: 'tiene más elementos de los permitidos',
    uniqueItems: 'hay elementos repetidos',
    allOf: 'no cumple todas las ramas',
    anyOf: 'no cumple ninguna rama',
    oneOf: 'no cumple exactamente una rama',
    not: 'cumple un esquema que no debía cumplir',
    then: 'no cumple la rama then',
    else: 'no cumple la rama else',
    minProperties: 'tiene menos claves de las exigidas',
    maxProperties: 'tiene más claves de las permitidas',
    $ref: 'referencia sin resolver, solo se admiten las locales',
  },

  failure: {
    'worker-crashed': 'El motor del documento falló. Vuelve a abrir el archivo',
    'client-disposed': 'El documento se cerró mientras se trabajaba con él',
    'document-missing': 'No hay ningún documento cargado',
    'document-too-large': 'El documento es demasiado grande para volver al editor',
    'compare-missing': 'Falta el documento con el que comparar',
    'node-unknown': 'Nodo desconocido',
    'value-too-large': 'El valor supera el límite permitido para copiarlo',
    'unescape-invalid': 'El texto no es una cadena JSON escapada',
    'toml-root': 'TOML exige un objeto en la raíz',
    'csv-root': 'CSV necesita un array de filas en la raíz',
    'circular-reference':
      'El documento tiene referencias circulares y JSON no puede representarlas',
    'yaml-expansion':
      'Las referencias del YAML se repiten tantas veces que el documento no cabría en memoria',
    'query-empty': 'La consulta está vacía',
    'query-root': 'La consulta debe empezar por $',
    'query-separator': 'Se esperaba . o [ en la posición',
    'query-name-dot': 'Falta el nombre después del punto',
    'query-name-descend': 'Falta el nombre después de ..',
    'query-bracket': 'Falta el corchete de cierre',
    'query-index': 'Índice no válido',
    'query-bound': 'Límite no válido',
    'schema-recursion':
      'El esquema se llama a sí mismo sin fin o el documento anida demasiados niveles',
    'schema-timeout':
      'El esquema tardó más de 30 segundos y se detuvo. Vuelve a abrir el documento',
    'jq-too-large': 'jq solo admite documentos de hasta 5 MB. Usa JSONPath para este documento',
    'jq-timeout': 'El programa jq tardó más de 10 segundos y se detuvo',
    'jq-superseded': 'Una consulta más reciente sustituyó a esta',
    'jq-crashed': 'jq agotó la memoria o falló. Prueba con un programa más acotado',
  },

  repair: 'Reparar',
  repairApplied: 'Correcciones aplicadas',
  repairKind: {
    trailingComma: 'comas finales',
    singleQuote: 'comillas simples',
    smartQuote: 'comillas tipográficas',
    unquotedKey: 'claves sin comillas',
    comment: 'comentarios',
    literal: 'literales no JSON',
  },

  clipboardBlocked: 'El navegador bloqueó el portapapeles',
  storageUnavailable:
    'El navegador no deja guardar documentos: las pestañas no sobrevivirán a la recarga.',
  pathCopied: 'Ruta copiada al portapapeles',
  valueCopied: 'Valor copiado al portapapeles',
  conversionCopied: 'Conversión copiada al portapapeles',
  resultCopied: 'Resultado copiado al portapapeles',
  linkCopied:
    'Enlace copiado. Contiene el documento entero: compártelo solo con quien deba leerlo.',
  shareFailure: {
    empty: 'No hay nada que compartir',
    tooLarge: 'El documento es demasiado grande para caber en una URL',
  },
  language: 'ES',
  switchLanguage: 'Cambiar a inglés',
  themeName: { system: 'del sistema', light: 'claro', dark: 'oscuro' },
  switchTheme: (next) => `Cambiar al tema ${next}`,
  sharedName: 'compartido.json',
  pastedName: 'pegado.json',
};

const EN: Messages = {
  locale: 'en',
  tagline: 'A local JSON workbench. Zero network.',
  oversize: (limit) =>
    `The editor and autosave switch off above ${limit}: holding that much text on the main thread would freeze the tab. Use the tree to navigate the document.`,

  documentActions: 'Document actions',
  format: 'Format',
  minify: 'Minify',
  sortKeys: 'Sort keys',
  escape: 'Escape',
  escapeHint: 'Turns the document into a JSON string',
  unescape: 'Unescape',
  unescapeHint: 'Recovers the document stored inside a JSON string',
  shareLink: 'Share link',
  shareLinkHint: 'The link contains the whole document: anyone who has it can read it',
  shortcut: (key) => `Ctrl/Cmd + Shift + ${key}`,

  dropFile: 'Drop a JSON file',
  dropHint: 'or click to pick one. Nothing leaves your machine.',
  openAnother: 'Open another document',
  dropCompare: 'Drop the document to compare against',
  dropSchema: 'Drop a JSON Schema to validate against',
  mockFromSchema: 'Use a JSON Schema',
  accordingTo: (name) => `from ${name}`,

  recentDocuments: 'Recent documents',
  forget: (name) => `Forget ${name}`,
  clearSaved: 'Clear saved',

  size: 'size',
  parse: 'parse',
  nodes: 'nodes',
  depth: 'depth',
  scan: 'scan',
  computeStats: 'Compute statistics',
  types: 'Types',
  branchSizes: 'Size by branch',
  kind: {
    object: 'objects',
    array: 'arrays',
    string: 'strings',
    number: 'numbers',
    boolean: 'booleans',
    null: 'nulls',
  },

  documentView: 'Document view',
  mode: {
    tree: 'Tree',
    query: 'Query',
    diff: 'Diff',
    convert: 'Convert',
    validate: 'Validate',
  },
  parsing: (name) => `Parsing ${name}...`,
  parseFailed: (name, error) => `Could not parse ${name}: ${error}`,

  searchPlaceholder: 'Search by key, value or path ($.users[0])',
  searchLabel: 'Search the document',
  searching: (query) => `Searching ${query}...`,
  noMatchesFor: (query) => `No matches for ${query}`,
  matches: (count) => `${count} matches`,
  searchResults: 'Search results',
  matchedIn: { key: 'key', value: 'value', path: 'path' },
  copyPathTitle: 'Copy path',
  limitReached: 'limit reached',
  inTime: (time) => `in ${time}`,

  treeLabel: 'Document tree',
  expand: 'Expand',
  collapse: 'Collapse',
  showInEditor: 'Show in the editor',
  showInTree: 'Show in the tree',
  hiddenSiblings: (count) => `${count} more`,
  path: 'path',
  value: 'value',

  versus: (name) => `vs ${name}`,
  matchArraysBy: 'match arrays by',
  byIndex: 'index',
  diffLayout: 'Changes layout',
  diffView: { list: 'List', split: 'Side by side' },
  exportDiff: 'Export',
  remove: 'Remove',
  comparing: 'Comparing...',
  documentsEqual: 'The two documents are identical.',
  changesLabel: 'Changes between documents',
  changeKind: { added: 'added', removed: 'removed', changed: 'changed' },

  converting: 'Converting...',
  copy: 'Copy',
  download: 'Download',
  howMany: 'how many',
  lossTitle: 'Check the result',
  truncatedPreview: (chars) =>
    `Showing the first ${chars} characters. Copy gives you the whole text.`,
  loss: {
    tomlRootNotTable: 'TOML requires an object at the root',
    tomlNullDropped: 'TOML has no null: the key disappears',
    csvRootNotRowArray: 'CSV needs an array of rows at the root',
    csvRowNotObject: 'Every row must be an object',
    csvNestedValue: 'A nested value is stored as JSON text and comes back as a string',
    csvFormula: 'Excel and Google Sheets run this cell as a formula',
    csvRaggedRows: 'Rows do not share keys: some cells will be empty',
    csvTypesLost: 'CSV is text: numbers and booleans come back as strings',
    mockRuleUnmet: 'The generated value does not satisfy one of the schema rules',
    schemaTruncated: 'The document is too deep or too varied: the result is incomplete',
  },

  queryLanguage: 'Query language',
  queryPlaceholder: {
    jsonpath: 'JSONPath query, for example $..price',
    jq: 'jq program, for example .users | map(.name)',
  },
  queryLabel: { jsonpath: 'JSONPath query', jq: 'jq program' },
  examples: 'examples',
  querying: 'Querying...',
  noMatches: 'No matches.',
  queryResults: 'Query results',
  noOutput: 'The program produces no output.',
  outputTruncated: 'The output is too large and has been cut, for copy and download as well.',

  against: (name) => `against ${name}`,
  validating: 'Validating...',
  documentValid: 'The document satisfies the schema.',
  violations: (count) => `${count} violations`,
  violationsLabel: 'Schema violations',
  uncheckedKeywords: (keywords) => `The schema uses rules that are not checked: ${keywords}`,
  rule: {
    schema: 'the schema must be an object',
    forbidden: 'the schema allows no value here',
    type: 'wrong type',
    enum: 'value is not one of the allowed ones',
    const: 'value does not match const',
    required: 'missing key',
    additionalProperties: 'key not allowed',
    minimum: 'below the minimum',
    maximum: 'above the maximum',
    exclusiveMinimum: 'does not exceed the exclusive minimum',
    exclusiveMaximum: 'does not fall below the exclusive maximum',
    multipleOf: 'not a multiple',
    minLength: 'shorter than the minimum',
    maxLength: 'longer than the maximum',
    pattern: 'does not match the pattern',
    minItems: 'fewer items than required',
    maxItems: 'more items than allowed',
    uniqueItems: 'contains repeated items',
    allOf: 'does not satisfy every branch',
    anyOf: 'does not satisfy any branch',
    oneOf: 'does not satisfy exactly one branch',
    not: 'satisfies a schema it must not satisfy',
    then: 'does not satisfy the then branch',
    else: 'does not satisfy the else branch',
    minProperties: 'fewer keys than required',
    maxProperties: 'more keys than allowed',
    $ref: 'unresolved reference, only local ones are supported',
  },

  failure: {
    'worker-crashed': 'The document engine failed. Open the file again',
    'client-disposed': 'The document was closed while it was still working',
    'document-missing': 'No document is loaded',
    'document-too-large': 'The document is too large to bring back into the editor',
    'compare-missing': 'The document to compare against is missing',
    'node-unknown': 'Unknown node',
    'value-too-large': 'The value is past the limit allowed for copying',
    'unescape-invalid': 'The text is not an escaped JSON string',
    'toml-root': 'TOML requires an object at the root',
    'csv-root': 'CSV needs an array of rows at the root',
    'circular-reference': 'The document has circular references and JSON cannot represent them',
    'yaml-expansion':
      'The YAML references repeat so many times that the document would not fit in memory',
    'query-empty': 'The query is empty',
    'query-root': 'The query must start with $',
    'query-separator': 'Expected . or [ at position',
    'query-name-dot': 'A name is missing after the dot',
    'query-name-descend': 'A name is missing after ..',
    'query-bracket': 'The closing bracket is missing',
    'query-index': 'Invalid index',
    'query-bound': 'Invalid bound',
    'schema-recursion':
      'The schema refers to itself endlessly or the document is nested too deeply',
    'schema-timeout':
      'The schema ran for more than 30 seconds and was stopped. Open the document again',
    'jq-too-large': 'jq only takes documents up to 5 MB. Use JSONPath for this one',
    'jq-timeout': 'The jq program ran for more than 10 seconds and was stopped',
    'jq-superseded': 'A newer query replaced this one',
    'jq-crashed': 'jq ran out of memory or failed. Try a narrower program',
  },

  repair: 'Repair',
  repairApplied: 'Fixes applied',
  repairKind: {
    trailingComma: 'trailing commas',
    singleQuote: 'single quotes',
    smartQuote: 'smart quotes',
    unquotedKey: 'unquoted keys',
    comment: 'comments',
    literal: 'non-JSON literals',
  },

  clipboardBlocked: 'The browser blocked the clipboard',
  storageUnavailable: 'The browser refuses to store documents: tabs will not survive a reload.',
  pathCopied: 'Path copied to the clipboard',
  valueCopied: 'Value copied to the clipboard',
  conversionCopied: 'Conversion copied to the clipboard',
  resultCopied: 'Result copied to the clipboard',
  linkCopied:
    'Link copied. It contains the whole document: send it only to people who may read it.',
  shareFailure: {
    empty: 'There is nothing to share',
    tooLarge: 'The document is too large to fit in a URL',
  },
  language: 'EN',
  switchLanguage: 'Switch to Spanish',
  themeName: { system: 'system', light: 'light', dark: 'dark' },
  switchTheme: (next) => `Switch to the ${next} theme`,
  sharedName: 'shared.json',
  pastedName: 'pasted.json',
};

export const CATALOGUE: Record<Locale, Messages> = { es: ES, en: EN };

export function detectLocale(): Locale {
  return navigator.language.toLowerCase().startsWith('es') ? 'es' : 'en';
}

export const MessagesContext = createContext<Messages>(ES);

export function useMessages(): Messages {
  return useContext(MessagesContext);
}
