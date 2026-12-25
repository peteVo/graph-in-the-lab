import type { Catalog } from "../locale";

// Trace steps from the API contain graph IDs or integer counts. Capture only
// whole tokens so an unrecognized message keeps its original meaning.
export const traceMessages = {
  "Reached {count} nodes.": [
    "{count} Knoten erreicht.",
    "Đã tới {count} đỉnh.",
  ],
  "{target} is unreachable from {source}.": [
    "{target} ist von {source} aus unerreichbar.",
    "Không thể tới {target} từ {source}.",
  ],
  "Path found from {source} to {target}.": [
    "Pfad von {source} nach {target} gefunden.",
    "Đã tìm thấy đường đi từ {source} tới {target}.",
  ],
  "Enqueue {source}.": [
    "{source} in die Warteschlange einfügen.",
    "Đưa {source} vào hàng đợi.",
  ],
  "Visit {node} at the head of the queue.": [
    "{node} am Anfang der Warteschlange besuchen.",
    "Thăm {node} ở đầu hàng đợi.",
  ],
  "Discover and enqueue {node}.": [
    "{node} entdecken und einreihen.",
    "Phát hiện và đưa {node} vào hàng đợi.",
  ],
  "Enter {source} and push its frame.": [
    "{source} betreten und den Rahmen auf den Stapel legen.",
    "Vào {source} và đẩy khung của nó vào ngăn xếp.",
  ],
  "Finish {node} and backtrack.": [
    "{node} abschließen und zurückgehen.",
    "Hoàn tất {node} và quay lui.",
  ],
  "Follow {edge} and enter {node}.": [
    "Über {edge} zu {node} gehen.",
    "Đi theo {edge} tới {node}.",
  ],
  "Edge {edge} has a negative weight.": [
    "Kante {edge} hat ein negatives Gewicht.",
    "Cạnh {edge} có trọng số âm.",
  ],
  "Edge {edge} has a negative capacity.": [
    "Kante {edge} hat eine negative Kapazität.",
    "Cạnh {edge} có dung lượng âm.",
  ],
  "Set the starting distance of {source} to zero.": [
    "Anfangsabstand von {source} auf null setzen.",
    "Đặt khoảng cách ban đầu của {source} bằng 0.",
  ],
  "Expand {node} from the priority queue.": [
    "{node} aus der Prioritätswarteschlange entnehmen und erweitern.",
    "Mở rộng {node} từ hàng đợi ưu tiên.",
  ],
  "Improve the distance to {node} through {edge}.": [
    "Abstand zu {node} über {edge} verkürzen.",
    "Rút ngắn khoảng cách tới {node} qua {edge}.",
  ],
  "Scan the arcs for improvements in pass {count}.": [
    "Im Durchlauf {count} Kanten auf Verbesserungen prüfen.",
    "Duyệt các cung để tìm cải thiện ở lượt {count}.",
  ],
  "Add {count} zero-indegree nodes to the queue.": [
    "{count} Knoten mit Eingangsgrad null einreihen.",
    "Đưa {count} đỉnh có bậc vào bằng 0 vào hàng đợi.",
  ],
  "Append {node} to the ordering.": [
    "{node} an die Reihenfolge anhängen.",
    "Thêm {node} vào cuối thứ tự.",
  ],
  "Remove one incoming arc to {node}.": [
    "Eine eingehende Kante von {node} entfernen.",
    "Xóa một cung đi vào {node}.",
  ],
  "Skip {edge} because both ends are in the same component.": [
    "{edge} überspringen, da beide Endpunkte zur selben Komponente gehören.",
    "Bỏ qua {edge} vì hai đầu thuộc cùng một thành phần.",
  ],
  "Add {edge} to join two components.": [
    "{edge} hinzufügen, um zwei Komponenten zu verbinden.",
    "Thêm {edge} để nối hai thành phần.",
  ],
  "Assign color {count} to {node}.": [
    "Farbe {count} an {node} vergeben.",
    "Gán màu {count} cho {node}.",
  ],
  "The greedy coloring uses {count} colors.": [
    "Die gierige Färbung verwendet {count} Farben.",
    "Thuật toán tham lam dùng {count} màu.",
  ],
} as const satisfies Catalog;

const patterns = Object.keys(traceMessages).map((key) => {
  const pattern = key
    .replaceAll(".", "\\.")
    .replace(
      /\{(\w+)\}/g,
      (_, name: string) =>
        "(?<" +
        name +
        ">" +
        (name === "count" ? "[0-9]+" : "[A-Za-z0-9][A-Za-z0-9._:-]{0,79}") +
        ")",
    );
  return { key, regex: new RegExp("^" + pattern + "$") };
});

export function traceText(
  message: string,
  t: (key: string, args?: Record<string, string>) => string,
) {
  for (const { key, regex } of patterns) {
    const groups = regex.exec(message)?.groups;
    if (groups) return t(key, groups);
  }
  return t(message);
}
