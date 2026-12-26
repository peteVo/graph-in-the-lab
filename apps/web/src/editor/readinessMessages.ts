import type { Catalog } from "../locale";
export const readinessMessages: Catalog = {
  "Add a node or choose a source to run this algorithm.": [
    "Füge einen Knoten hinzu oder wähle einen Startknoten, um den Algorithmus auszuführen.",
    "Thêm một đỉnh hoặc chọn đỉnh nguồn để chạy thuật toán này.",
  ],
  "Choose a target node to run this algorithm.": [
    "Wähle einen Zielknoten, um den Algorithmus auszuführen.",
    "Chọn đỉnh đích để chạy thuật toán này.",
  ],
  "Graph readiness": ["Graph prüfen", "Kiểm tra đồ thị"],
  Input: ["Eingabe", "Đầu vào"],
  "Saved revision {revision}": [
    "Gespeicherte Version {revision}",
    "Phiên bản đã lưu {revision}",
  ],
  "Unsaved draft": ["Ungespeicherter Entwurf", "Bản nháp chưa lưu"],
  "Full graph": ["Vollständiger Graph", "Toàn bộ đồ thị"],
  "Filtered selection": ["Gefilterte Auswahl", "Lựa chọn đã lọc"],
  "nodes / edges": ["Knoten / Kanten", "đỉnh / cạnh"],
  "Full editor graph · {nodes} nodes · {edges} edges": [
    "Gesamter Graph im Editor · {nodes} Knoten · {edges} Kanten",
    "Toàn bộ đồ thị trong trình chỉnh sửa · {nodes} đỉnh · {edges} cạnh",
  ],
  Direction: ["Richtung", "Hướng"],
  Directed: ["Gerichtet", "Có hướng"],
  Undirected: ["Ungerichtet", "Vô hướng"],
  "Self-loops": ["Schleifen", "Khuyên"],
  "Extra parallel edges": [
    "Zusätzliche parallele Kanten",
    "Cạnh song song bổ sung",
  ],
  "Missing weights": ["Fehlende Gewichte", "Trọng số bị thiếu"],
  "Negative weights": ["Negative Gewichte", "Trọng số âm"],
  Unweighted: ["Ungewichtet", "Không trọng số"],
  "Weak components": [
    "Schwache Zusammenhangskomponenten",
    "Thành phần liên thông yếu",
  ],
  Components: ["Komponenten", "Thành phần liên thông"],
  "Largest sizes": [
    "Größte Komponenten nach Größe",
    "Kích thước các thành phần lớn nhất",
  ],
  Isolates: ["Isolierte Knoten", "Đỉnh cô lập"],
  "Analysis limits": ["Grenzen der Analyse", "Giới hạn phân tích"],
  "Single failures · Simple undirected graph without weights or loops, up to 150 nodes and 500 edges":
    [
      "Einzelausfälle · Einfacher ungerichteter Graph ohne Gewichte oder Schleifen, bis zu 150 Knoten und 500 Kanten",
      "Lỗi đơn · Đồ thị đơn vô hướng, không trọng số hay khuyên, tối đa 150 đỉnh và 500 cạnh",
    ],
  Supported: ["Unterstützt", "Được hỗ trợ"],
  "Use a compatible copy": [
    "Geeignete Kopie verwenden",
    "Dùng bản sao tương thích",
  ],
  "Trace size · Up to 128 nodes and 768 edges": [
    "Ablaufprotokoll · Bis zu 128 Knoten und 768 Kanten",
    "Kích thước vết thuật toán · Tối đa 128 đỉnh và 768 cạnh",
  ],
  "Within limit": ["Im Rahmen", "Trong giới hạn"],
  "Use a smaller graph": ["Kleineren Graphen verwenden", "Dùng đồ thị nhỏ hơn"],
  "Analytics · Up to 1,500 nodes and 30,000 edges, with a work limit of 4,000,000":
    [
      "Analyse · Bis zu 1.500 Knoten und 30.000 Kanten bei einem Aufwand von höchstens 4.000.000",
      "Phân tích · Tối đa 1.500 đỉnh và 30.000 cạnh với giới hạn tính toán là 4.000.000",
    ],
  "Analytics work equals nodes × (nodes + edges) · {work}": [
    "Aufwand der Analyse gleich Knoten × (Knoten + Kanten) · {work}",
    "Khối lượng tính toán bằng số đỉnh × (số đỉnh + số cạnh) · {work}",
  ],
  "Use an undirected copy for single failures only if direction can be ignored.":
    [
      "Verwende für Einzelausfälle nur dann eine ungerichtete Kopie, wenn die Richtung unerheblich ist.",
      "Chỉ dùng bản sao vô hướng để xét lỗi đơn khi có thể bỏ qua hướng.",
    ],
  "Single failures assume equal links. Use a copy without weights if appropriate.":
    [
      "Einzelausfälle setzen gleichwertige Kanten voraus. Verwende gegebenenfalls eine ungewichtete Kopie.",
      "Lỗi đơn giả định các cạnh tương đương. Dùng bản sao không trọng số nếu phù hợp.",
    ],
  "Review parallel links before converting a copy to a simple graph.": [
    "Prüfe parallele Kanten vor der Umwandlung einer Kopie in einen einfachen Graphen.",
    "Kiểm tra các cạnh song song trước khi chuyển bản sao thành đồ thị đơn.",
  ],
  "Remove self-loops in a copy before testing single failures.": [
    "Entferne vor dem Test einzelner Ausfälle die Schleifen in einer Kopie.",
    "Bỏ khuyên trong bản sao trước khi thử lỗi đơn.",
  ],
  "Supply all missing weights before saving.": [
    "Ergänze fehlende Gewichte vor dem Speichern.",
    "Bổ sung mọi trọng số còn thiếu trước khi lưu.",
  ],
  "Negative weights exclude Dijkstra and A*. Check for reachable negative cycles with Bellman–Ford.":
    [
      "Negative Gewichte schließen Dijkstra und A* aus. Prüfe mit Bellman–Ford auf erreichbare negative Zyklen.",
      "Trọng số âm không cho phép dùng Dijkstra và A*. Hãy dùng Bellman–Ford để kiểm tra các chu trình âm có thể tới được.",
    ],
  "No path crosses weak components. Check which pairs are reachable before comparing distances.":
    [
      "Kein Pfad verbindet verschiedene schwache Komponenten. Prüfe vor dem Distanzvergleich die Erreichbarkeit.",
      "Không có đường đi giữa các thành phần liên thông yếu khác nhau. Kiểm tra khả năng đi tới trước khi so sánh khoảng cách.",
    ],
  "Filter the graph and choose visible nodes and edges for analytics.": [
    "Filtere den Graphen und wähle für die Analyse die sichtbaren Knoten und Kanten.",
    "Lọc đồ thị và chọn các đỉnh và cạnh đang hiển thị để phân tích.",
  ],
  "Add nodes and edges to study routes.": [
    "Füge Knoten und Kanten für die Wegsuche hinzu.",
    "Thêm đỉnh và cạnh để tìm đường đi.",
  ],
};
