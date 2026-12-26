import type { Catalog } from "../locale";

export const failureMessages = {
  "A split rate needs at least one removal on each graph.": [
    "Die Ausfallrate erfordert mindestens eine Entfernung je Graph.",
    "Cần ít nhất một lần loại bỏ trên mỗi đồ thị để tính tỷ lệ tách.",
  ],
  "Split probability · First {a}% · Second {b}% · Change {delta} percentage points":
    [
      "Trennungswahrscheinlichkeit · Erster Graph {a} % · Zweiter Graph {b} % · Änderung {delta} Prozentpunkte",
      "Xác suất tách · Đồ thị thứ nhất {a}% · Đồ thị thứ hai {b}% · Thay đổi {delta} điểm phần trăm",
    ],
  "Each rate describes its own network under uniform single failures. Network size and structure can both affect it.":
    [
      "Jede Rate gilt für das jeweilige Netzwerk bei gleichverteilten Einzelausfällen. Größe und Struktur können beide die Rate beeinflussen.",
      "Mỗi tỷ lệ mô tả một mạng khi từng phần tử có cùng xác suất hỏng. Cả kích thước và cấu trúc mạng đều có thể ảnh hưởng đến tỷ lệ này.",
    ],
  "Match nodes across projects": [
    "Knoten verschiedener Projekte zuordnen",
    "Ghép đỉnh giữa các dự án",
  ],
  "Choose nodes with the same meaning. IDs and labels can refer to different things across projects. Each node can appear once.":
    [
      "Wähle Knoten mit derselben Bedeutung. IDs und Beschriftungen können zwischen Projekten unterschiedliche Bedeutungen haben. Jeder Knoten darf einmal vorkommen.",
      "Chọn các đỉnh có cùng ý nghĩa. Mã và nhãn có thể chỉ các đối tượng khác nhau giữa các dự án. Mỗi đỉnh chỉ được ghép một lần.",
    ],
  "Second network node": ["Knoten des zweiten Netzwerks", "Đỉnh mạng thứ hai"],
  "First network node": ["Knoten des ersten Netzwerks", "Đỉnh mạng thứ nhất"],
  "Select a node": ["Knoten auswählen", "Chọn một đỉnh"],
  "Match pair": ["Paar zuordnen", "Ghép cặp"],
  "Matched node failures": ["Zugeordnete Knotenausfälle", "Lỗi đỉnh đã ghép"],
  Match: ["Zuordnung", "Cặp"],
  "First · Largest / original": [
    "Erster Graph · Größte / ursprünglich",
    "Thứ nhất · Lớn nhất / gốc",
  ],
  "Second · Largest / original": [
    "Zweiter Graph · Größte / ursprünglich",
    "Thứ hai · Lớn nhất / gốc",
  ],
  "Change in percentage points": [
    "Änderung in Prozentpunkten",
    "Thay đổi theo điểm phần trăm",
  ],
  Actions: ["Aktionen", "Thao tác"],
  Unmatch: ["Zuordnung lösen", "Hủy ghép"],
  "Node matches stay outside the study. Download them separately with the study digest and the two sets of IDs.":
    [
      "Zuordnungen werden getrennt gespeichert. Lade sie mit der Prüfsumme der Studie und beiden ID-Listen separat herunter.",
      "Cặp đỉnh nằm ngoài nghiên cứu. Tải riêng các cặp cùng mã kiểm tra của nghiên cứu và hai bộ mã đỉnh.",
    ],
  "Download node matches": ["Zuordnungen herunterladen", "Tải các cặp đỉnh"],

  "Isolated nodes ({count})": [
    "Isolierte Knoten ({count})",
    "Đỉnh cô lập ({count})",
  ],
  "Lost edges ({count})": [
    "Entfallene Kanten ({count})",
    "Cạnh bị mất ({count})",
  ],
  "Return to comparison": ["Zurück zum Vergleich", "Quay lại so sánh"],
  "Match identical IDs across these revisions": [
    "Gleiche IDs in beiden Versionen verknüpfen",
    "Liên kết các mã giống nhau giữa hai phiên bản",
  ],
  "No matching removal is visible in this revision.": [
    "In dieser Version ist kein entsprechender Ausfall sichtbar.",
    "Không có trường hợp loại bỏ tương ứng đang hiển thị trong phiên bản này.",
  ],
  "Downloads include only the selected revisions and the comparison. Save the JSON file to reopen it later.":
    [
      "Der Download enthält nur die ausgewählten Versionen und den Vergleich. Speichere die JSON-Datei zum späteren Öffnen.",
      "Tệp tải xuống chỉ chứa các phiên bản đã chọn và kết quả so sánh. Lưu tệp JSON để mở lại sau.",
    ],
  "Read the results": ["Ergebnisse verstehen", "Đọc kết quả"],
  "A reachable pair consists of two distinct nodes joined by a path. Each pair counts once. Isolated nodes each form a component.":
    [
      "Ein erreichbares Paar besteht aus zwei verschiedenen Knoten, die ein Pfad verbindet. Jedes Paar zählt einmal. Jeder isolierte Knoten bildet eine Komponente.",
      "Một cặp có đường đi gồm hai đỉnh khác nhau nối với nhau qua một đường đi. Mỗi cặp chỉ tính một lần. Mỗi đỉnh cô lập tạo thành một thành phần.",
    ],

  "Experiment input": ["Eingabe für das Experiment", "Đầu vào thí nghiệm"],
  "Generated networks": ["Erzeugte Netzwerke", "Mạng được tạo"],
  "Saved networks": ["Gespeicherte Netzwerke", "Mạng đã lưu"],
  "Comparison graph": ["Vergleichsgraph", "Đồ thị đối chiếu"],
  "Source graph": ["Ausgangsgraph", "Đồ thị gốc"],
  "Choose a saved graph": [
    "Gespeicherten Graphen wählen",
    "Chọn đồ thị đã lưu",
  ],
  "Comparison revision": ["Vergleichsversion", "Phiên bản đối chiếu"],
  "Source revision": ["Ausgangsversion", "Phiên bản gốc"],
  "Dashed links show the selected removal.": [
    "Gestrichelte Kanten zeigen die gewählte Entfernung.",
    "Nét đứt chỉ các cạnh bị loại bỏ.",
  ],
  "Revision {revision}": ["Version {revision}", "Phiên bản {revision}"],
  "Original · Nodes {nodes} · Edges {edges} · Components {components} · Reachable pairs {pairs}":
    [
      "Original · Knoten {nodes} · Kanten {edges} · Komponenten {components} · Erreichbare Paare {pairs}",
      "Ban đầu · {nodes} đỉnh · {edges} cạnh · {components} thành phần · {pairs} cặp có đường đi",
    ],
  "{splits} of {total} removals split a component ({percent}%).": [
    "In {splits} von {total} Fällen zerfällt eine Komponente ({percent} %).",
    "Trong {splits} trên {total} trường hợp, một thành phần bị tách ({percent}%).",
  ],
  "There are no elements of this type to remove.": [
    "Es gibt keine Elemente dieses Typs zum Entfernen.",
    "Không có phần tử thuộc loại này để loại bỏ.",
  ],
  "After removing {element} · Components {count} · Reachable pairs {pairs}": [
    "Nach Entfernen von {element} · Komponenten {count} · Erreichbare Paare {pairs}",
    "Sau khi bỏ {element}, còn {count} thành phần và {pairs} cặp có đường đi.",
  ],
  "Only removals that split a component": [
    "Nur Fälle mit einer geteilten Komponente",
    "Chỉ hiện trường hợp tách thành phần",
  ],
  "Individual removals": ["Einzelne Ausfälle", "Từng trường hợp loại bỏ"],
  "Removed edge": ["Entfernte Kante", "Cạnh bị bỏ"],
  "Removed node": ["Entfernter Knoten", "Đỉnh bị bỏ"],
  Components: ["Komponenten", "Thành phần"],
  "Largest / original": ["Größte / ursprünglich", "Lớn nhất / ban đầu"],
  "Largest / remaining": ["Größte / verbleibend", "Lớn nhất / còn lại"],
  "Reachable pairs": ["Erreichbare Paare", "Cặp có đường đi"],
  "No single removal splits a component.": [
    "Kein Einzelausfall teilt eine Komponente.",
    "Không trường hợp loại riêng lẻ nào làm tách thành phần.",
  ],
  "Source and result digests": [
    "Prüfsummen für Quelle und Ergebnis",
    "Mã kiểm tra nguồn và kết quả",
  ],
  Graph: ["Graph", "Đồ thị"],
  Result: ["Ergebnis", "Kết quả"],
  "Study verified · Read only": [
    "Studie geprüft · Schreibgeschützt",
    "Đã xác minh nghiên cứu · Chỉ đọc",
  ],
  "Comparison complete": ["Vergleich abgeschlossen", "Đã so sánh xong"],
  "Each edge is removed once from the original graph.": [
    "Jede Kante wird einzeln aus dem ursprünglichen Graphen entfernt.",
    "Mỗi lần bỏ đúng một cạnh khỏi đồ thị ban đầu.",
  ],
  "Each node is removed once with its incident edges.": [
    "Jeder Knoten wird einzeln mit allen angrenzenden Kanten entfernt.",
    "Mỗi lần bỏ đúng một đỉnh cùng các cạnh liên thuộc.",
  ],
  "Each choice has equal probability. The table enumerates every possible single removal on this graph.":
    [
      "Alle Möglichkeiten sind gleich wahrscheinlich. Die Tabelle enthält alle möglichen Einzelentfernungen in diesem Graphen.",
      "Mọi lựa chọn đều có xác suất như nhau. Bảng liệt kê mọi trường hợp loại bỏ một phần tử trên đồ thị này.",
    ],
  "Select a row to inspect the removal. Dashed links disappear. A dash in the table means the denominator is zero.":
    [
      "Wähle eine Zeile aus. Gestrichelte Kanten entfallen. Ein Strich in der Tabelle bedeutet, dass der Nenner null ist.",
      "Chọn một hàng để xem thay đổi. Các cạnh nét đứt bị loại. Dấu gạch ngang trong bảng cho biết mẫu số bằng 0.",
    ],
  "The file contains the selected graphs, attributes, positions, notes and results. Check private data before sharing.":
    [
      "Die Datei enthält die gewählten Graphen, Attribute, Positionen, Notizen und Ergebnisse. Prüfe vor dem Teilen, ob private Daten enthalten sind.",
      "Tệp chứa đồ thị đã chọn, thuộc tính, vị trí, ghi chú và kết quả. Kiểm tra dữ liệu riêng tư trước khi chia sẻ.",
    ],
  "Download study JSON": [
    "Studie als JSON herunterladen",
    "Tải nghiên cứu JSON",
  ],
  "Study SHA-256": ["SHA-256 der Studie", "SHA-256 của nghiên cứu"],
  "Unable to compare networks.": [
    "Netzwerke konnten nicht verglichen werden.",
    "Không thể so sánh mạng.",
  ],
  "Which removal breaks a connection?": [
    "Welcher Ausfall trennt das Netzwerk?",
    "Loại bỏ phần tử nào làm mất kết nối?",
  ],
  "Choose complete saved revisions. Draft edits and view filters are excluded. Compare up to 150 nodes and 500 edges per graph.":
    [
      "Wähle gespeicherte Versionen. Entwürfe und Ansichtsfilter bleiben unberücksichtigt. Pro Graph sind bis zu 150 Knoten und 500 Kanten möglich.",
      "Chọn phiên bản đã lưu đầy đủ. Bỏ qua chỉnh sửa nháp và bộ lọc hiển thị. Mỗi đồ thị có tối đa 150 đỉnh và 500 cạnh.",
    ],
  "Save a graph before running a comparison, or open a study file below.": [
    "Speichere vor dem Vergleich einen Graphen oder öffne unten eine Studie.",
    "Lưu đồ thị trước khi so sánh hoặc mở tệp nghiên cứu bên dưới.",
  ],
  "Compare another revision or graph": [
    "Mit anderer Version oder anderem Graphen vergleichen",
    "So sánh với phiên bản hoặc đồ thị khác",
  ],
  "Remove one at a time": ["Einzeln entfernen", "Lần lượt loại từng phần tử"],
  Edges: ["Kanten", "Cạnh"],
  Nodes: ["Knoten", "Đỉnh"],
  "Prediction or note (optional)": [
    "Vorhersage oder Notiz (optional)",
    "Dự đoán hoặc ghi chú (tùy chọn)",
  ],
  "Compare removals": ["Ausfälle vergleichen", "So sánh các lần loại bỏ"],
  "Open and verify a study": [
    "Studie öffnen und prüfen",
    "Mở và xác minh nghiên cứu",
  ],
  "Recalculate every result locally. No project will be imported or changed. Matching digests cannot identify the author.":
    [
      "Alle Ergebnisse werden lokal neu berechnet. Projekte bleiben unverändert. Gleiche Prüfsummen belegen keine Urheberschaft.",
      "Tính lại mọi kết quả trên máy. Không nhập hay sửa dự án. Mã kiểm tra trùng khớp không xác định được tác giả.",
    ],
  "Study JSON file": ["JSON-Datei der Studie", "Tệp nghiên cứu JSON"],
  "Cancel comparison": ["Vergleich abbrechen", "Hủy so sánh"],
  "Failure analysis is limited to 150 nodes and 500 edges.": [
    "Die Ausfallanalyse ist auf 150 Knoten und 500 Kanten begrenzt.",
    "Phân tích giới hạn ở 150 đỉnh và 500 cạnh.",
  ],
  "Failure analysis requires a simple, loop-free, undirected, unweighted graph.":
    [
      "Die Ausfallanalyse benötigt einen einfachen, ungerichteten und ungewichteten Graphen ohne Schleifen.",
      "Cần đồ thị đơn vô hướng, không trọng số và không có khuyên.",
    ],
  "Choose two different saved revisions.": [
    "Wähle zwei verschiedene gespeicherte Versionen.",
    "Chọn hai phiên bản đã lưu khác nhau.",
  ],
  "This study exceeds 16 MiB. Use smaller graphs.": [
    "Die Studie überschreitet 16 MiB. Nutze kleinere Graphen.",
    "Nghiên cứu vượt quá 16 MiB. Hãy dùng đồ thị nhỏ hơn.",
  ],
  "The study has inconsistent source revisions or targets.": [
    "Die Versionen oder Ausfalltypen der Studie sind inkonsistent.",
    "Phiên bản nguồn hoặc loại phần tử bị loại không nhất quán.",
  ],
  "Graph contents differ from the saved graph digest.": [
    "Der Graph stimmt nicht mit seiner gespeicherten Prüfsumme überein.",
    "Nội dung đồ thị không khớp với mã kiểm tra đã lưu.",
  ],
  "The original network metrics do not match.": [
    "Die Kennzahlen des Ausgangsgraphen stimmen nicht überein.",
    "Các chỉ số mạng gốc không khớp.",
  ],
  "The individual removal results do not match.": [
    "Die Ergebnisse der einzelnen Ausfälle weichen ab.",
    "Kết quả của từng trường hợp loại bỏ không khớp.",
  ],
  "The failure summary or result digest does not match.": [
    "Die Zusammenfassung oder Prüfsumme stimmt nicht überein.",
    "Tóm tắt hoặc mã kiểm tra kết quả không khớp.",
  ],
  "The study notes, graph order or study digest changed.": [
    "Notizen, Reihenfolge oder Prüfsumme der Studie haben sich geändert.",
    "Ghi chú, thứ tự đồ thị hoặc mã kiểm tra nghiên cứu đã thay đổi.",
  ],
} as const satisfies Catalog;
