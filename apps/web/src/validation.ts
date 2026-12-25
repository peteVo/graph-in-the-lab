// The HTTP API is shared with scripts and continues to return canonical English.
// Match complete messages only. Unknown diagnostics retain their original detail.
export const validationMessages = {
  "The attribute “{attribute}” is mapped more than once.": [
    "Das Attribut „{attribute}“ wurde mehrfach zugeordnet.",
    "Thuộc tính “{attribute}” được ánh xạ nhiều lần.",
  ],
  "Required edge column(s) missing: {columns}.": [
    "Erforderliche Kantenspalten fehlen: {columns}.",
    "Thiếu cột bắt buộc cho cạnh: {columns}.",
  ],
  "Required node column '{column}' is missing.": [
    "Die erforderliche Knotenspalte „{column}“ fehlt.",
    "Thiếu cột bắt buộc “{column}” cho đỉnh.",
  ],
  "{n} nodes allow at most {limit} edges.": [
    "Bei {n} Knoten sind höchstens {limit} Kanten möglich.",
    "Với {n} đỉnh, số cạnh tối đa là {limit}.",
  ],
  "Attachments per new node must be smaller than the node count.": [
    "Pro neuem Knoten muss die Zahl der Verbindungen kleiner als die Knotenzahl sein.",
    "Số cạnh nối thêm cho mỗi đỉnh mới phải nhỏ hơn số đỉnh.",
  ],
  "Ring neighbors must be even and smaller than the node count.": [
    "Die Anzahl der Ringnachbarn muss gerade und kleiner als die Knotenzahl sein.",
    "Số đỉnh kề trên vòng phải là số chẵn và nhỏ hơn số đỉnh.",
  ],
  "Block sizes may sum to at most {limit} nodes.": [
    "Alle Blöcke zusammen dürfen höchstens {limit} Knoten enthalten.",
    "Tổng số đỉnh của các khối không được vượt quá {limit}.",
  ],
  "The probability matrix needs one row and column per block.": [
    "Die Wahrscheinlichkeitsmatrix benötigt je Block eine Zeile und eine Spalte.",
    "Ma trận xác suất cần một hàng và một cột cho mỗi khối.",
  ],
  "The probability matrix must be symmetric.": [
    "Die Wahrscheinlichkeitsmatrix muss symmetrisch sein.",
    "Ma trận xác suất phải đối xứng.",
  ],
  "Grid dimensions may produce at most {limit} nodes.": [
    "Das Gitter darf höchstens {limit} Knoten enthalten.",
    "Kích thước lưới chỉ được tạo tối đa {limit} đỉnh.",
  ],
  "The tree may contain at most {limit} nodes.": [
    "Der Baum darf höchstens {limit} Knoten enthalten.",
    "Cây chỉ được chứa tối đa {limit} đỉnh.",
  ],
  "The local API returned HTTP {code}.": [
    "Die lokale API meldete HTTP {code}.",
    "API cục bộ trả về mã HTTP {code}.",
  ],
  "Failed to fetch": [
    "Lokale API nicht erreichbar. Prüfe, ob sie läuft.",
    "Không thể kết nối với API cục bộ. Hãy kiểm tra xem API có đang chạy không.",
  ],
} as const;

const patterns = [
  [
    /^The attribute “(?<attribute>.+)” is mapped more than once\.$/,
    "The attribute “{attribute}” is mapped more than once.",
  ],
  [
    /^Required edge column\(s\) missing: (?<columns>.+)\.$/,
    "Required edge column(s) missing: {columns}.",
  ],
  [
    /^Required node column '(?<column>.+)' is missing\.$/,
    "Required node column '{column}' is missing.",
  ],
  [
    /^(?<n>\d+) nodes allow at most (?<limit>\d+) edges\.$/,
    "{n} nodes allow at most {limit} edges.",
  ],
  [
    /^Block sizes may sum to at most (?<limit>\d+) nodes\.$/,
    "Block sizes may sum to at most {limit} nodes.",
  ],
  [
    /^Grid dimensions may produce at most (?<limit>\d+) nodes\.$/,
    "Grid dimensions may produce at most {limit} nodes.",
  ],
  [
    /^The tree may contain at most (?<limit>\d+) nodes\.$/,
    "The tree may contain at most {limit} nodes.",
  ],
  [
    /^The local API returned HTTP (?<code>\d{3})\.$/,
    "The local API returned HTTP {code}.",
  ],
] as const;

export function validationText(message: string, index: 0 | 1) {
  if (Object.hasOwn(validationMessages, message))
    return validationMessages[message as keyof typeof validationMessages][
      index
    ];
  for (const [regex, key] of patterns) {
    const groups = regex.exec(message)?.groups;
    if (groups)
      return validationMessages[key][index].replace(
        /\{(\w+)\}/g,
        (_, name: string) => groups[name],
      );
  }
  return message;
}
