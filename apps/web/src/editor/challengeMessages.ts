import type { Catalog } from "../locale";
export const challengeMessages = {
  "Every pair is already connected by an edge.": [
    "Jedes Paar ist bereits durch eine Kante verbunden.",
    "Mọi cặp đỉnh đều đã có cạnh nối trực tiếp.",
  ],
  "Try the one-link challenge with a connected graph of 3 to 20 nodes.": [
    "Probiere die Aufgabe mit einem zusammenhängenden Graphen mit 3 bis 20 Knoten.",
    "Hãy thử thêm một cạnh trên đồ thị liên thông có từ 3 đến 20 đỉnh.",
  ],
  "One extra link": ["Eine zusätzliche Kante", "Thêm một cạnh"],
  "One-link challenge": [
    "Aufgabe mit einer zusätzlichen Kante",
    "Thử thách thêm một cạnh",
  ],
  "You can add one edge. Which choice leaves the fewest bridges? A bridge is an edge whose removal splits a component.":
    [
      "Du darfst eine Kante hinzufügen. Bei welcher Wahl bleiben die wenigsten Brücken übrig? Eine Brücke ist eine Kante, deren Entfernung eine Komponente teilt.",
      "Bạn có thể thêm một cạnh. Lựa chọn nào để lại ít cạnh cầu nhất? Xóa một cạnh cầu sẽ tách một thành phần liên thông.",
    ],
  "New connection": ["Neue Verbindung", "Liên kết mới"],
  "Choose two nodes": ["Zwei Knoten auswählen", "Chọn hai đỉnh"],
  "Predict how many bridges will remain": [
    "Wie viele Brücken werden übrig bleiben?",
    "Dự đoán số cạnh cầu còn lại",
  ],
  "Check prediction": ["Vorhersage prüfen", "Kiểm tra dự đoán"],
  "Bridges before {before} · Predicted {prediction} · After {after}": [
    "Brücken vorher {before} · Vorhersage {prediction} · Nachher {after}",
    "Cạnh cầu ban đầu {before} · Dự đoán {prediction} · Sau khi thêm {after}",
  ],
  "Each option costs one link. Rank by remaining bridges, then by the mean number of disconnected pairs after a uniformly chosen edge fails. IDs break ties.":
    [
      "Jede Option kostet eine Kante. Zuerst zählt die Zahl verbleibender Brücken, dann die mittlere Zahl getrennter Paare beim Ausfall einer gleichverteilt gewählten Kante. Bei Gleichstand entscheiden die IDs.",
      "Mỗi phương án tốn một cạnh. Xếp theo số cạnh cầu còn lại, sau đó theo số cặp mất kết nối trung bình khi một cạnh được chọn ngẫu nhiên đồng đều bị hỏng. Nếu bằng nhau thì xếp theo mã.",
    ],
  "Mean lost pairs · Before {before} · After {after}": [
    "Mittlere Zahl getrennter Paare · Vorher {before} · Nachher {after}",
    "Số cặp mất kết nối trung bình · Trước {before} · Sau {after}",
  ],
  "Best by enumeration · {best}. Farthest pair by hop count · {heuristic}.": [
    "Beste Wahl nach vollständigem Vergleich · {best}. Größter Abstand nach Kantenzahl · {heuristic}.",
    "Tốt nhất khi xét mọi trường hợp · {best}. Cặp xa nhất theo số bước · {heuristic}.",
  ],
  "All possible links": [
    "Alle möglichen Verbindungen",
    "Mọi liên kết có thể thêm",
  ],
  Bridges: ["Brücken", "Cạnh cầu"],
  "Mean lost pairs": [
    "Mittlere Zahl getrennter Paare",
    "Số cặp mất kết nối trung bình",
  ],
  "Original hops": ["Ursprüngliche Schrittzahl", "Số bước ban đầu"],
  "Your choice": ["Deine Wahl", "Lựa chọn của bạn"],
  "A new link protects the bridges on its path. Two simultaneous failures or a lost node can still break the network.":
    [
      "Die neue Kante schützt die Brücken auf ihrem Pfad. Zwei gleichzeitige Ausfälle oder ein verlorener Knoten können das Netz weiterhin trennen.",
      "Liên kết mới bảo vệ các cạnh cầu trên đường đi của nó. Hai sự cố đồng thời hoặc mất một đỉnh vẫn có thể làm mạng mất liên thông.",
    ],
  "What risk remains, and why?": [
    "Welches Risiko bleibt und warum?",
    "Còn rủi ro nào và vì sao?",
  ],
  "Opening the draft leaves this comparison. The prediction and explanation go into the new graph’s attributes. Save the draft to keep it.":
    [
      "Beim Öffnen des Entwurfs verlässt du den Vergleich. Vorhersage und Erklärung werden in den Attributen des neuen Graphen abgelegt. Speichere den Entwurf, um ihn zu behalten.",
      "Mở bản nháp sẽ đóng phần so sánh. Dự đoán và giải thích được đưa vào thuộc tính đồ thị mới. Hãy lưu bản nháp để giữ lại.",
    ],
  "Open proposed graph as a draft": [
    "Vorschlag als Entwurf öffnen",
    "Mở đồ thị đề xuất dưới dạng bản nháp",
  ],
  "A scenario needs room for three graph attributes.": [
    "Ein Szenario benötigt Platz für drei Graphattribute.",
    "Kịch bản cần chỗ cho ba thuộc tính đồ thị.",
  ],
} as const satisfies Catalog;
