import type { Catalog } from "../locale";
export const nestedMessages: Catalog = {
  "Nested repetitions": ["Verschachtelte Wiederholungen", "Lặp lồng nhau"],
  "Sources of variation": ["Ursachen der Streuung", "Nguồn biến thiên"],
  "{graphs} independent networks · {runs} runs · Overall mean {mean}": [
    "{graphs} unabhängige Netzwerke · {runs} Läufe · Gesamtmittel {mean}",
    "{graphs} mạng độc lập · {runs} lượt chạy · Trung bình chung {mean}",
  ],
  "Each point is the largest surviving component divided by the original node count. A line marks the network mean. Coincident points overlap.":
    [
      "Jeder Punkt zeigt die Größe der größten verbleibenden Komponente geteilt durch die ursprüngliche Knotenzahl. Die Linie markiert das Netzwerkmittel. Gleiche Werte überlagern sich.",
      "Mỗi điểm biểu diễn kích thước thành phần lớn nhất còn lại chia cho số đỉnh ban đầu. Đường thẳng đánh dấu trung bình của mạng. Các điểm cùng giá trị chồng lên nhau.",
    ],
  "Repeated removals by network": [
    "Wiederholte Ausfälle je Netzwerk",
    "Các lần loại bỏ theo mạng",
  ],
  Network: ["Netzwerk", "Mạng"],
  "Outcomes from 0 to 1": ["Ergebnisse von 0 bis 1", "Kết quả từ 0 đến 1"],
  Mean: ["Mittelwert", "Trung bình"],
  "Sample variance": ["Stichprobenvarianz", "Phương sai mẫu"],
  "Graph seed": ["Graph-Startwert", "Hạt giống đồ thị"],
  "Variances use squared fractions. Each graph contributes one mean. Runs on the same graph share its topology.":
    [
      "Varianzen werden in quadrierten Anteilen gemessen. Jeder Graph liefert einen Mittelwert. Läufe auf demselben Graphen teilen seine Struktur.",
      "Phương sai tính theo bình phương tỷ lệ. Mỗi đồ thị đóng góp một giá trị trung bình. Các lượt trên cùng một đồ thị có chung cấu trúc.",
    ],
  "Within networks": ["Innerhalb der Netzwerke", "Trong từng mạng"],
  "Variance of network means": [
    "Varianz der Netzwerkmittel",
    "Phương sai của các trung bình mạng",
  ],
  "Between networks after correction": [
    "Zwischen den Netzwerken nach Korrektur",
    "Giữa các mạng sau hiệu chỉnh",
  ],
  "Between networks with a lower limit of zero": [
    "Zwischen den Netzwerken mit Untergrenze null",
    "Giữa các mạng với giới hạn dưới bằng không",
  ],
  "The correction subtracts the average within-network variance divided by {repeats} from the variance of network means.":
    [
      "Die Korrektur zieht die durchschnittliche Varianz innerhalb der Netzwerke geteilt durch {repeats} von der Varianz der Netzwerkmittel ab.",
      "Phép hiệu chỉnh lấy phương sai của các trung bình mạng trừ đi phương sai trung bình trong mỗi mạng chia cho {repeats}.",
    ],
  "The corrected estimate is negative because of sampling noise. The true variance cannot be negative. More networks can help distinguish the sources.":
    [
      "Die korrigierte Schätzung ist durch Stichprobenschwankungen negativ. Die wahre Varianz kann nicht negativ sein. Mehr Netzwerke können helfen, die Ursachen zu unterscheiden.",
      "Ước lượng đã hiệu chỉnh âm do dao động lấy mẫu. Phương sai thực không thể âm. Tăng số mạng có thể giúp phân biệt các nguồn biến thiên.",
    ],
  "Outcomes, seeds and graph digests": [
    "Ergebnisse, Startwerte und Graph-Prüfsummen",
    "Kết quả, hạt giống và mã kiểm tra đồ thị",
  ],
  "Removals on network {index}": [
    "Ausfälle in Netzwerk {index}",
    "Loại bỏ trên mạng {index}",
  ],
  Repeat: ["Wiederholung", "Lần lặp"],
  "Process seed": ["Prozess-Startwert", "Hạt giống quá trình"],
  "Endpoint fraction": ["Endwert als Anteil", "Tỷ lệ cuối"],
  "Download variation report": [
    "Streuungsbericht herunterladen",
    "Tải báo cáo biến thiên",
  ],
  "Could not run the experiment.": [
    "Das Experiment konnte nicht ausgeführt werden.",
    "Không thể chạy thí nghiệm.",
  ],
  "How much variation comes from the network?": [
    "Wie viel Streuung geht auf das Netzwerk zurück?",
    "Mạng gây ra bao nhiêu biến thiên?",
  ],
  "Generate independent networks from one family. Repeat random node removal on each unchanged starting network with a fresh process seed. Download the results before leaving this view.":
    [
      "Erzeuge unabhängige Netzwerke einer Familie. Wiederhole zufällige Knotenausfälle auf jedem unveränderten Ausgangsnetzwerk mit neuem Prozess-Startwert. Lade die Ergebnisse vor dem Verlassen herunter.",
      "Tạo các mạng độc lập cùng họ. Lặp lại việc loại bỏ đỉnh ngẫu nhiên từ mỗi mạng gốc với hạt giống quá trình mới. Tải kết quả trước khi rời chế độ xem này.",
    ],
  "Network family": ["Netzwerkfamilie", "Họ mạng"],
  "Nodes per network": ["Knoten je Netzwerk", "Số đỉnh mỗi mạng"],
  "Random removals": ["Zufällige Ausfälle", "Số đỉnh loại ngẫu nhiên"],
  "Independent networks": ["Unabhängige Netzwerke", "Mạng độc lập"],
  "Runs per network": ["Läufe je Netzwerk", "Số lượt mỗi mạng"],
  "Master seed": ["Hauptstartwert", "Hạt giống chính"],
  Cancel: ["Abbrechen", "Hủy"],
  "Measure variation": ["Streuung messen", "Đo biến thiên"],
};
