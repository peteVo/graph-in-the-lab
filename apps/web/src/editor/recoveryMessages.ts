import type { Catalog } from "../locale";

export const recoveryMessages: Catalog = {
  Seed: ["Startwert", "Hạt giống"],
  "Reachable pairs after damage {actual} · Mean for matched random subsets {mean} of {total}":
    [
      "Erreichbare Paare nach Ausfällen {actual} · Mittelwert für gleich große Zufallsmengen {mean} von {total}",
      "Số cặp còn đường đi sau sự cố {actual} · Trung bình của các tập con ngẫu nhiên cùng kích thước {mean} trên {total}",
    ],
  "Scores divide reachable pairs by the original number of reachable pairs. Higher repair area means faster recovery.":
    [
      "Der Anteil bezieht sich auf alle ursprünglich erreichbaren Paare. Eine größere Fläche bedeutet schnellere Erholung.",
      "Tỷ lệ bằng số cặp còn đường đi chia cho số cặp có đường đi ban đầu. Diện tích phục hồi càng lớn thì mạng phục hồi càng nhanh.",
    ],
  "The solid line reverses the damage order. The dashed line prioritizes the largest original endpoint degree sum.":
    [
      "Die durchgezogene Linie kehrt die Ausfallfolge um. Die gestrichelte Linie bevorzugt die höchste ursprüngliche Gradsumme beider Endpunkte.",
      "Đường liền đảo ngược thứ tự hư hại. Đường đứt ưu tiên cạnh có tổng bậc ban đầu của hai đầu mút cao nhất.",
    ],
  "Matched disruption and recovery": [
    "Abgestimmte Störung und Wiederherstellung",
    "Gián đoạn và phục hồi khớp cặp",
  ],
  "Compare restoration orders": [
    "Wiederherstellungsreihenfolgen vergleichen",
    "So sánh thứ tự phục hồi",
  ],
  "Group affected edges by attribute": [
    "Betroffene Kanten nach Attribut gruppieren",
    "Nhóm cạnh bị ảnh hưởng theo thuộc tính",
  ],
  "Choose edge attribute": ["Kantenattribut auswählen", "Chọn thuộc tính cạnh"],
  "Choose typed value": ["Typisierten Wert auswählen", "Chọn giá trị có kiểu"],
  "Unclassified edges": ["Nicht klassifizierte Kanten", "Cạnh chưa phân loại"],
  "Ordered source edge IDs": [
    "Geordnete IDs der Quellkanten",
    "ID cạnh nguồn theo thứ tự",
  ],
  "Enter one unique source edge ID per line. This exact order defines the damage sequence.":
    [
      "Geben Sie pro Zeile eine eindeutige ID der Quellkante ein. Diese Reihenfolge bestimmt die Schadensfolge.",
      "Nhập một ID cạnh nguồn duy nhất trên mỗi dòng. Thứ tự này xác định chuỗi hư hại.",
    ],
  "Select one attribute value or enter an ordered edge list": [
    "Wählen Sie einen Attributwert oder geben Sie eine geordnete Kantenliste ein",
    "Chọn một giá trị thuộc tính hoặc nhập danh sách cạnh theo thứ tự",
  ],
  "Enter seed": ["Seed eingeben", "Nhập seed"],
  "Random subset draws": [
    "Ziehungen zufälliger Teilmengen",
    "Số lần lấy mẫu tập con ngẫu nhiên",
  ],
  "Showing {shown} of {total} draws. Download the JSON for every sampled subset.":
    [
      "{shown} von {total} Ziehungen werden angezeigt. Laden Sie das JSON für alle gezogenen Teilmengen herunter.",
      "Đang hiển thị {shown}/{total} lần lấy mẫu. Tải JSON để xem mọi tập con đã lấy.",
    ],
  "Compare repair orders": [
    "Reparaturreihenfolgen vergleichen",
    "So sánh thứ tự sửa chữa",
  ],
  "Cancel comparison": ["Vergleich abbrechen", "Hủy so sánh"],
  "Calculating matched recovery curves": [
    "Abgestimmte Wiederherstellungskurven werden berechnet",
    "Đang tính đường cong phục hồi khớp cặp",
  ],
  "The comparison was cancelled": [
    "Der Vergleich wurde abgebrochen",
    "So sánh đã bị hủy",
  ],
  "No edge studies are available for this comparison": [
    "Für diesen Vergleich sind keine Kantenstudien verfügbar",
    "Không có nghiên cứu cạnh cho so sánh này",
  ],
  "Choose at least one affected edge": [
    "Wählen Sie mindestens eine betroffene Kante aus",
    "Chọn ít nhất một cạnh bị ảnh hưởng",
  ],
  "Use at most 500 affected edges": [
    "Verwenden Sie höchstens 500 betroffene Kanten",
    "Dùng tối đa 500 cạnh bị ảnh hưởng",
  ],
  "The source graph must have at most 150 nodes and 500 edges": [
    "Der Quellgraph darf höchstens 150 Knoten und 500 Kanten haben",
    "Đồ thị nguồn phải có tối đa 150 đỉnh và 500 cạnh",
  ],
  "Recovery comparisons need a simple, loop-free, undirected, unweighted graph":
    [
      "Für Wiederherstellungsvergleiche ist ein einfacher, schleifenfreier, ungerichteter und ungewichteter Graph erforderlich",
      "So sánh phục hồi cần đồ thị đơn, không có vòng lặp, vô hướng và không trọng số",
    ],
  "Duplicate edge ID {id}": [
    "Kanten-ID {id} ist doppelt vorhanden",
    "ID cạnh {id} bị trùng",
  ],
  "Unknown edge ID {id}": [
    "Kanten-ID {id} ist unbekannt",
    "Không biết ID cạnh {id}",
  ],
  "Enter at least one edge ID.": [
    "Geben Sie mindestens eine Kanten-ID ein.",
    "Nhập ít nhất một ID cạnh.",
  ],
  "Connectivity fraction": ["Konnektivitätsanteil", "Tỷ lệ liên thông"],
  "Reachable unordered node pairs": [
    "Erreichbare ungeordnete Knotenpaare",
    "Cặp đỉnh không thứ tự có thể tới được",
  ],
  "Damage curve": ["Schadenskurve", "Đường cong hư hại"],
  Damage: ["Schaden", "Hư hại"],
  "Reverse repair": ["Umgekehrte Reparatur", "Sửa chữa theo thứ tự ngược"],
  "Original degree repair": [
    "Reparatur nach ursprünglichem Grad",
    "Sửa chữa theo bậc ban đầu",
  ],
  "Repair step": ["Reparaturschritt", "Bước sửa chữa"],
  "Damage step": ["Schadensschritt", "Bước hư hại"],
  "Removed edge": ["Entfernte Kante", "Cạnh đã xóa"],
  "Restored edge": ["Wiederhergestellte Kante", "Cạnh đã khôi phục"],
  "Pairs recovered at step": [
    "In diesem Schritt wiederhergestellte Paare",
    "Số cặp được khôi phục ở bước này",
  ],
  "Recovered pair difference": [
    "Differenz wiederhergestellter Paare",
    "Chênh lệch số cặp được khôi phục",
  ],
  "Connectivity score": ["Konnektivitätswert", "Điểm liên thông"],
  "Area during damage": [
    "Fläche während des Schadens",
    "Diện tích trong quá trình hư hại",
  ],
  "Area during repair": [
    "Fläche während der Reparatur",
    "Diện tích trong quá trình sửa chữa",
  ],
  "Whole disruption and repair area": [
    "Gesamtfläche von Störung und Reparatur",
    "Diện tích toàn bộ gián đoạn và sửa chữa",
  ],
  "Equal repair times are assumed. The final connectivity is the same after every edge is restored. Intermediate pair recovery can differ.":
    [
      "Es werden gleiche Reparaturzeiten angenommen. Nach Wiederherstellung aller Kanten ist die Konnektivität immer gleich. Die zwischenzeitliche Wiederherstellung von Paaren kann abweichen.",
      "Giả định thời gian sửa chữa bằng nhau. Liên thông cuối cùng giống nhau khi mọi cạnh được khôi phục. Số cặp phục hồi ở các bước giữa có thể khác.",
    ],
  "A repair area is the trapezoidal mean connectivity across the damaged start and every restoration step. It is undefined when there are no repairs.":
    [
      "Die Reparaturfläche ist die trapezförmige mittlere Konnektivität vom beschädigten Startzustand bis zu jedem Reparaturschritt. Ohne Reparaturen ist sie nicht definiert.",
      "Diện tích sửa chữa là trung bình liên thông theo hình thang từ trạng thái hư hại đến từng bước phục hồi. Không xác định nếu không có bước sửa chữa.",
    ],
  "Random placement reference": [
    "Referenz für zufällige Platzierung",
    "Mốc đặt ngẫu nhiên",
  ],
  "Each draw selects the same number of edges uniformly without replacement. A subset may appear in more than one draw.":
    [
      "Jede Ziehung wählt gleichverteilt und ohne Zurücklegen dieselbe Anzahl Kanten. Eine Teilmenge kann in mehreren Ziehungen vorkommen.",
      "Mỗi lần lấy mẫu chọn cùng số cạnh đồng đều và không hoàn lại. Một tập con có thể xuất hiện ở nhiều lần lấy mẫu.",
    ],
  Draw: ["Ziehung", "Lần lấy mẫu"],
  "Subset edge IDs": ["Kanten-IDs der Teilmenge", "ID cạnh trong tập con"],
  "Subset reachable pairs": [
    "Erreichbare Paare der Teilmenge",
    "Cặp tới được trong tập con",
  ],
  "Download comparison JSON": [
    "Vergleichs-JSON herunterladen",
    "Tải JSON so sánh",
  ],
  "Source edge order": ["Reihenfolge der Quellkanten", "Thứ tự cạnh nguồn"],
  "The original graph has no reachable unordered node pairs, so connectivity fractions are undefined.":
    [
      "Der Originalgraph hat keine erreichbaren ungeordneten Knotenpaare. Daher sind Konnektivitätsanteile nicht definiert.",
      "Đồ thị gốc không có cặp đỉnh không thứ tự nào tới được, nên tỷ lệ liên thông không xác định.",
    ],
};
