import type { Catalog } from "../locale";

const resultMessages: Catalog = {
  "Interpretation by cell": ["Interpretation je Zelle", "Diễn giải theo ô"],
  "For {cell}, the endpoint is {outcome}. Its denominator is the original {nodes} nodes. There are {n} completed repetitions from {planned} planned runs.":
    [
      "Für {cell} ist der Endwert {outcome}. Der Nenner umfasst die ursprünglichen {nodes} Knoten. Es gibt {n} abgeschlossene Wiederholung(en) aus {planned} geplanten Läufen.",
      "Với {cell}, kết quả cuối là {outcome}. Mẫu số là {nodes} đỉnh ban đầu. Có {n} lần lặp hoàn tất trong {planned} lượt dự kiến.",
    ],
  "largest connected component after removals, divided by the original node count":
    [
      "größte zusammenhängende Komponente nach Entfernungen, geteilt durch die ursprüngliche Knotenzahl",
      "thành phần liên thông lớn nhất sau khi loại bỏ, chia cho tổng số đỉnh ban đầu",
    ],
  "nodes ever infectious, including the initial case, divided by the original node count":
    [
      "jemals infektiöse Knoten einschließlich des Anfangsfalls, geteilt durch die ursprüngliche Knotenzahl",
      "các đỉnh từng nhiễm bệnh, gồm ca ban đầu, chia cho tổng số đỉnh ban đầu",
    ],
  "The endpoint is a fraction from 0 to 1. This is a synthetic network simulation. It does not estimate real-world or clinical outcomes.":
    [
      "Der Endwert ist ein Anteil von 0 bis 1. Dies ist eine Simulation synthetischer Netzwerke und schätzt keine realen oder klinischen Ergebnisse.",
      "Kết quả cuối là tỷ lệ từ 0 đến 1. Đây là mô phỏng mạng tổng hợp, không ước tính kết quả ngoài đời hay lâm sàng.",
    ],
  "Run accounting": ["Laufübersicht", "Thống kê lượt chạy"],
  "A statistical estimate is not available until every planned run has a completed endpoint.":
    [
      "Eine statistische Schätzung ist erst verfügbar, wenn jeder geplante Lauf einen abgeschlossenen Endwert hat.",
      "Chưa có ước tính thống kê cho đến khi mọi lượt dự kiến đều có kết quả cuối hoàn tất.",
    ],
  "{complete} of {planned} runs have endpoints. Completed {completed}, queued {queued}, running {running}, paused {paused}, cancelled {cancelled}, failed {failed}, missing endpoints {missing}.":
    [
      "{complete} von {planned} Läufen haben Endwerte. Abgeschlossen {completed}, eingereiht {queued}, laufend {running}, pausiert {paused}, abgebrochen {cancelled}, fehlgeschlagen {failed}, fehlende Endwerte {missing}.",
      "{complete}/{planned} lượt có kết quả cuối. Hoàn tất {completed}, đang chờ {queued}, đang chạy {running}, tạm dừng {paused}, đã hủy {cancelled}, thất bại {failed}, thiếu kết quả {missing}.",
    ],
  "Detected {count} identical repeat runs. They remain in the recorded report but do not provide independent evidence.":
    [
      "{count} identische Wiederholungen erkannt. Sie bleiben im gespeicherten Bericht, liefern aber keine unabhängigen Belege.",
      "Phát hiện {count} lượt lặp giống hệt. Chúng vẫn nằm trong báo cáo đã lưu nhưng không cung cấp bằng chứng độc lập.",
    ],
  "Some runs have no completed endpoint. Estimates use only completed endpoints. Comparisons may be unavailable when matched pairs are missing.":
    [
      "Einige Läufe haben keinen abgeschlossenen Endwert. Schätzungen verwenden nur abgeschlossene Endwerte. Vergleiche können bei fehlenden Paaren nicht verfügbar sein.",
      "Một số lượt không có kết quả cuối hoàn tất. Ước tính chỉ dùng kết quả đã hoàn tất. So sánh có thể không khả dụng khi thiếu cặp ghép.",
    ],
  "Matched repetition differences": [
    "Gepaarte Differenzen je Wiederholung",
    "Chênh lệch theo lần lặp ghép cặp",
  ],
  "These are the same graph and process seeds in the same family. Each value is other cell minus reference, in endpoint fraction (0.05 = 5 percentage points).":
    [
      "Dies sind dieselben Graph- und Prozess-Seeds innerhalb derselben Familie. Jeder Wert ist andere Zelle minus Referenz in Endwertanteilen (0,05 = 5 Prozentpunkte).",
      "Các giá trị dùng cùng seed đồ thị và seed tiến trình trong cùng họ mạng. Mỗi giá trị là ô kia trừ ô tham chiếu, theo tỷ lệ kết quả (0,05 = 5 điểm phần trăm).",
    ],
  Repeat: ["Wiederholung", "Lần lặp"],
  Difference: ["Differenz", "Chênh lệch"],
  "Pairs shown": ["Angezeigte Paare", "Số cặp hiển thị"],
  "No matched endpoint pairs are available for this reported contrast.": [
    "Für diesen berichteten Vergleich sind keine gepaarten Endwerte verfügbar.",
    "Không có cặp kết quả ghép nào cho so sánh được báo cáo này.",
  ],
  "The reported contrast uses matched pairs, but only {count} pair(s) have completed endpoints in both cells.":
    [
      "Der berichtete Vergleich verwendet gepaarte Werte, aber nur {count} Paar(e) haben in beiden Zellen abgeschlossene Endwerte.",
      "So sánh dùng cặp ghép, nhưng chỉ có {count} cặp có kết quả hoàn tất ở cả hai ô.",
    ],
};

export default resultMessages;
