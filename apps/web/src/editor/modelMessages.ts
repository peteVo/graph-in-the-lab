export const modelMessages = {
  None: ["Keine", "Không có"],
  "No links": ["Keine Verbindungen", "Không có liên kết"],
  "The specified graph implies conditional independence under the Markov assumption.":
    [
      "Unter der Markow-Annahme folgt aus dem angegebenen Graphen bedingte Unabhängigkeit.",
      "Theo giả định Markov, đồ thị đã cho hàm ý độc lập có điều kiện.",
    ],
  "An active path permits dependence.": [
    "Ein aktiver Pfad lässt Abhängigkeit zu.",
    "Một đường đi hoạt động cho phép có sự phụ thuộc.",
  ],
  "Intervention means": [
    "Mittelwerte der Intervention",
    "Giá trị trung bình khi can thiệp",
  ],
  Variable: ["Variable", "Biến"],
  Observed: ["Beobachtet", "Quan sát"],
  Intervened: ["Nach Intervention", "Sau can thiệp"],
  "Sample shift": ["Stichprobendifferenz", "Chênh lệch trong mẫu"],
  "Model shift": ["Modelldifferenz", "Chênh lệch theo mô hình"],
  "Specified DAG": ["Vorgegebener DAG", "DAG đã cho"],
  "Estimated equivalence class": [
    "Geschätzte Äquivalenzklasse",
    "Lớp tương đương ước lượng",
  ],
  "Dashed lines are reversible. Arrows agree across compatible DAGs.": [
    "Gestrichelte Kanten sind umkehrbar. Die Pfeile stimmen in allen kompatiblen DAGs überein.",
    "Các cạnh nét đứt có thể đảo chiều. Hướng mũi tên giống nhau trong tất cả DAG tương thích.",
  ],
  "No DAG agrees with the inferred colliders. Dashed lines show unresolved adjacencies.":
    [
      "Kein DAG passt zu den ermittelten Kollidern. Gestrichelte Linien zeigen ungeklärte Nachbarschaften.",
      "Không có DAG nào phù hợp với các cấu trúc hội tụ suy ra. Nét đứt biểu thị các quan hệ kề chưa xác định hướng.",
    ],
  "Discovery uses observational rows only. Stability counts how often a link was retained in 40 bootstrap samples.":
    [
      "Die Struktursuche verwendet nur Beobachtungsdaten. Die Stabilität zählt, in wie vielen der 40 Bootstrap-Stichproben eine Verbindung erhalten blieb.",
      "Việc tìm cấu trúc chỉ dùng dữ liệu quan sát. Độ ổn định đếm số lần một liên kết được giữ lại trong 40 mẫu bootstrap.",
    ],
  "Causal graph comparison": [
    "Vergleich der Kausalgraphen",
    "So sánh đồ thị nhân quả",
  ],
  Pair: ["Paar", "Cặp"],
  Specified: ["Vorgegeben", "Đã cho"],
  "PC estimate": ["PC-Schätzung", "Ước lượng PC"],
  Stability: ["Stabilität", "Độ ổn định"],
  "PC assumes independent samples, a faithful linear Gaussian DAG, no latent confounding and no selection bias. Sampling error and cancelling effects can change the result. Stability measures resampling consistency. Observed associations alone cannot establish causation.":
    [
      "PC setzt unabhängige Stichproben, einen linearen gaußschen DAG mit Faithfulness, keine verborgenen Störfaktoren und keine Selektionsverzerrung voraus. Stichprobenfehler und sich aufhebende Effekte können das Ergebnis ändern. Stabilität misst die Übereinstimmung bei erneuter Stichprobenziehung. Beobachtete Zusammenhänge allein belegen keine Kausalität.",
      "PC giả định các mẫu độc lập, một DAG Gauss tuyến tính thỏa tính trung thành, không có yếu tố gây nhiễu ẩn và không có sai lệch chọn mẫu. Sai số lấy mẫu và các hiệu ứng triệt tiêu nhau có thể làm thay đổi kết quả. Độ ổn định đo tính nhất quán khi lấy mẫu lại. Chỉ dựa vào liên hệ quan sát được thì không thể xác lập quan hệ nhân quả.",
    ],
  "Partial correlations": ["Partielle Korrelationen", "Tương quan riêng phần"],
  Given: ["Bedingt auf", "Điều kiện"],
  "Partial r": ["Partielles r", "r riêng phần"],
  "p-value": ["p-Wert", "Giá trị p"],
  Decision: ["Entscheidung", "Quyết định"],
  Remove: ["Entfernen", "Loại bỏ"],
  "Retain at this step": ["In diesem Schritt behalten", "Giữ ở bước này"],
  "Download model and samples": [
    "Modell und Stichproben herunterladen",
    "Tải mô hình và các mẫu",
  ],
  "Use specified DAG": ["Vorgegebenen DAG verwenden", "Dùng DAG đã cho"],
  "Build a synthetic directed acyclic graph (DAG). Each variable adds its parents’ weighted values to independent standard normal noise. An arrow describes an assumption you set.":
    [
      "Erstelle einen synthetischen gerichteten azyklischen Graphen (DAG). Jede Variable addiert die gewichteten Werte ihrer Eltern zu unabhängigem standardnormalverteiltem Rauschen. Jeder Pfeil steht für eine von dir gesetzte Annahme.",
      "Tạo một đồ thị có hướng không chu trình (DAG) giả lập. Mỗi biến cộng giá trị có trọng số của các biến cha vào nhiễu độc lập có phân phối chuẩn tắc. Mũi tên biểu thị giả định do bạn đặt ra.",
    ],
  Variables: ["Variablen", "Biến"],
  "Graph editor": ["Grapheditor", "Trình chỉnh sửa đồ thị"],
  "Edit causal arrows": [
    "Kausalpfeile bearbeiten",
    "Chỉnh sửa mũi tên nhân quả",
  ],
  Direction: ["Richtung", "Hướng"],
  Coefficient: ["Koeffizient", "Hệ số"],
  From: ["Von", "Từ"],
  To: ["Nach", "Đến"],
  "Condition on": ["Bedingung", "Điều kiện theo"],
  "Intervene on": ["Intervention bei", "Can thiệp vào"],
  "Set value": ["Wert festlegen", "Đặt giá trị"],
  Samples: ["Stichprobenumfang", "Số mẫu"],
  Seed: ["Startwert", "Hạt giống"],
  "PC threshold": ["PC-Schwellenwert", "Ngưỡng PC"],
  "Study causal graph": ["Kausalgraph untersuchen", "Khảo sát đồ thị nhân quả"],
  "Conditioning tests paths in the original DAG. Intervention sets one variable to a constant in a separate simulation. The PC algorithm estimates possible graph structures from observations.":
    [
      "Die Konditionierung prüft Pfade im ursprünglichen DAG. Die Intervention setzt eine Variable in einer separaten Simulation auf einen festen Wert. Der PC-Algorithmus schätzt mögliche Graphstrukturen aus Beobachtungen.",
      "Việc đặt điều kiện kiểm tra các đường đi trong DAG gốc. Can thiệp đặt một biến thành hằng số trong một mô phỏng riêng. Thuật toán PC ước lượng các cấu trúc đồ thị có thể có từ dữ liệu quan sát.",
    ],
  "{left} and {right} are {relation}{condition}.": [
    "{left} und {right} sind {relation}{condition}.",
    "{left} và {right} {relation}{condition}.",
  ],
  " given {variables}": [" gegeben {variables}", " khi biết {variables}"],
  " without conditioning": [
    " ohne Konditionierung",
    " khi không đặt điều kiện",
  ],
  "d-separated": ["d-separiert", "d-tách biệt"],
  "d-connected": ["d-verbunden", "d-liên thông"],
  "Intervention on {variable} · set to {value}": [
    "Intervention bei {variable} · Wert {value}",
    "Can thiệp vào {variable} · đặt thành {value}",
  ],
  "The intervention replaces the equation for {variable}. Both samples use the same noise. The model shift is the exact change in population mean under the specified equations.":
    [
      "Die Intervention ersetzt die Gleichung für {variable}. Beide Stichproben verwenden dasselbe Rauschen. Die Modelldifferenz ist die exakte Änderung des Populationsmittelwerts nach den vorgegebenen Gleichungen.",
      "Can thiệp thay thế phương trình của {variable}. Hai mẫu dùng cùng một nhiễu. Chênh lệch theo mô hình là thay đổi chính xác của trung bình tổng thể theo các phương trình đã cho.",
    ],
  "PC estimate · {count} compatible DAG": [
    "PC-Schätzung · {count} kompatibler DAG",
    "Ước lượng PC · {count} DAG tương thích",
  ],
  "PC estimate · {count} compatible DAGs": [
    "PC-Schätzung · {count} kompatible DAGs",
    "Ước lượng PC · {count} DAG tương thích",
  ],
  "Inspect {count} conditional independence tests": [
    "{count} Tests auf bedingte Unabhängigkeit ansehen",
    "Xem {count} kiểm định độc lập có điều kiện",
  ],
  "The search removes a link at the first p-value above {alpha}. This threshold is exploratory and applies per test. A large p-value cannot prove independence.":
    [
      "Die Suche entfernt eine Verbindung beim ersten p-Wert über {alpha}. Diese explorative Schwelle gilt für jeden einzelnen Test. Ein großer p-Wert beweist keine Unabhängigkeit.",
      "Thuật toán loại bỏ liên kết khi lần đầu gặp giá trị p lớn hơn {alpha}. Ngưỡng thăm dò này áp dụng riêng cho từng kiểm định. Giá trị p lớn không chứng minh tính độc lập.",
    ],
  "Fewest hops": ["Wenigste Schritte", "Ít bước nhất"],
  Random: ["Zufällig", "Ngẫu nhiên"],
  "Training return · points per episode": [
    "Trainingsertrag · Punkte pro Episode",
    "Tổng thưởng huấn luyện · điểm mỗi tập",
  ],
  "Mean training return in blocks of up to 50 episodes": [
    "Mittlerer Trainingsertrag in Blöcken von bis zu 50 Episoden",
    "Tổng thưởng huấn luyện trung bình theo nhóm tối đa 50 tập",
  ],
  Block: ["Block", "Nhóm"],
  "Each point averages up to 50 episodes, including exploration.": [
    "Jeder Punkt mittelt bis zu 50 Episoden einschließlich der Erkundung.",
    "Mỗi điểm là trung bình của tối đa 50 tập, bao gồm cả quá trình khám phá.",
  ],
  "Evaluation replay ·": ["Wiedergabe der Auswertung ·", "Phát lại đánh giá ·"],
  "Bridge and detour. Current node ": [
    "Brücke und Umweg. Aktueller Knoten ",
    "Cầu và đường vòng. Đỉnh hiện tại ",
  ],
  "% failure": ["% Ausfall", "% thất bại"],
  "Crossing failed. Returned to Start.": [
    "Überquerung fehlgeschlagen. Zurück bei Start.",
    "Qua cầu thất bại. Đã quay về Start.",
  ],
  "Moved to ": ["Weiter zu ", "Đã di chuyển đến "],
  "Goal reached.": ["Ziel erreicht.", "Đã đến đích."],
  "Time ran out.": ["Zeit abgelaufen.", "Hết thời gian."],
  Policy: ["Strategie", "Chính sách"],
  Trial: ["Versuch", "Lượt thử"],
  Back: ["Zurück", "Quay lại"],
  "Next move": ["Nächster Zug", "Bước tiếp theo"],
  "Trial moves": ["Versuchsschritte", "Các bước trong lượt thử"],
  Move: ["Zug", "Bước"],
  Choice: ["Wahl", "Lựa chọn"],
  Arrival: ["Ankunft", "Điểm đến"],
  Reward: ["Belohnung", "Phần thưởng"],
  "Evaluation with exploration off for Q-learning": [
    "Auswertung ohne Erkundung beim Q-Learning",
    "Đánh giá Q-learning khi tắt khám phá",
  ],
  "Policy comparison": ["Strategievergleich", "So sánh chính sách"],
  "Mean points": ["Mittlere Punktzahl", "Điểm trung bình"],
  "Mean moves": ["Mittlere Zugzahl", "Số bước trung bình"],
  "Reached goal": ["Ziel erreicht", "Đến đích"],
  "Fewest hops ignores bridge failures. Random chooses a neighbor uniformly. All policies face the same random draws at each step of a trial.":
    [
      "Die Strategie mit den wenigsten Schritten ignoriert Brückenausfälle. Die Zufallsstrategie wählt alle Nachbarn mit gleicher Wahrscheinlichkeit. Für alle Strategien gelten in jedem Versuchsschritt dieselben Zufallsziehungen.",
      "Chính sách ít bước nhất bỏ qua khả năng qua cầu thất bại. Chính sách ngẫu nhiên chọn đều trong các đỉnh kề. Các chính sách dùng cùng các lần rút ngẫu nhiên ở mỗi bước của một lượt thử.",
    ],
  "Inspect action values and visits": [
    "Aktionswerte und Besuche prüfen",
    "Xem giá trị hành động và số lần truy cập",
  ],
  "Each row estimates the remaining points after choosing that neighbor. The highest value guides the next move. Unvisited choices retain their initial zero.":
    [
      "Jede Zeile schätzt die verbleibenden Punkte nach Wahl dieses Nachbarn. Der höchste Wert bestimmt den nächsten Zug. Unbesuchte Optionen behalten den Anfangswert null.",
      "Mỗi hàng ước lượng số điểm còn lại sau khi chọn đỉnh kề đó. Giá trị cao nhất quyết định bước tiếp theo. Lựa chọn chưa được thử giữ giá trị ban đầu bằng không.",
    ],
  "Action values": ["Aktionswerte", "Giá trị hành động"],
  "Moves left": ["Verbleibende Züge", "Số bước còn lại"],
  At: ["Ort", "Tại"],
  Value: ["Wert", "Giá trị"],
  Visits: ["Besuche", "Số lần truy cập"],
  Selected: ["Ausgewählt", "Đã chọn"],
  Yes: ["Ja", "Có"],
  "Inspect training returns": [
    "Trainingserträge prüfen",
    "Xem tổng thưởng huấn luyện",
  ],
  "Training returns": ["Trainingserträge", "Tổng thưởng huấn luyện"],
  Episodes: ["Episoden", "Số tập"],
  "Results describe a single trained policy in this simulation. The report includes all episodes, action values and evaluation traces.":
    [
      "Die Ergebnisse beschreiben eine einzelne in dieser Simulation trainierte Strategie. Der Bericht enthält alle Episoden, Aktionswerte und Auswertungsverläufe.",
      "Kết quả mô tả một chính sách được huấn luyện trong mô phỏng này. Báo cáo gồm mọi tập, giá trị hành động và vết đánh giá.",
    ],
  "Download navigation report": [
    "Navigationsbericht herunterladen",
    "Tải báo cáo điều hướng",
  ],
  "Use route graph": ["Routengraph verwenden", "Dùng đồ thị lộ trình"],
  "Reach Goal in eight moves. Take the bridge in two moves or the detour in four. Each move costs one point and reaching Goal adds ten. A failed crossing costs four points total and returns you to Start.":
    [
      "Erreiche Goal in acht Zügen. Über die Brücke brauchst du zwei Züge, über den Umweg vier. Jeder Zug kostet einen Punkt. Goal bringt zehn Punkte. Eine gescheiterte Überquerung kostet insgesamt vier Punkte und führt zu Start zurück.",
      "Đến Goal trong tám bước. Qua cầu mất hai bước, đi đường vòng mất bốn. Mỗi bước mất một điểm và đến Goal được cộng mười điểm. Qua cầu thất bại mất tổng cộng bốn điểm và đưa bạn về Start.",
    ],
  "Bridge failure (0–1)": [
    "Ausfall der Brücke (0–1)",
    "Xác suất qua cầu thất bại (0–1)",
  ],
  "Exploration (0–1)": ["Erkundung (0–1)", "Khám phá (0–1)"],
  "Training seed": ["Startwert fürs Training", "Hạt giống huấn luyện"],
  "Evaluation seed": ["Startwert für die Auswertung", "Hạt giống đánh giá"],
  "Train Q-learning": ["Q-Learning trainieren", "Huấn luyện Q-learning"],
  "The policy chooses a neighbor based on location and moves left. Exploration sets the chance of a random choice in training. Use a different seed for evaluation.":
    [
      "Die Strategie wählt einen Nachbarn anhand des Orts und der verbleibenden Züge. Erkundung bestimmt die Wahrscheinlichkeit einer zufälligen Wahl beim Training. Verwende zur Auswertung einen anderen Startwert.",
      "Chính sách chọn đỉnh kề theo vị trí và số bước còn lại. Mức khám phá xác định xác suất lựa chọn ngẫu nhiên khi huấn luyện. Dùng hạt giống khác khi đánh giá.",
    ],
  "Step {step} of {total} · {location} · {points} points.": [
    "Schritt {step} von {total} · {location} · {points} Punkte.",
    "Bước {step} trên {total} · {location} · {points} điểm.",
  ],
  "Trained for {episodes} episodes · Evaluated each policy on 100 paired trials":
    [
      "Training über {episodes} Episoden · Jede Strategie wurde in 100 gepaarten Versuchen ausgewertet",
      "Huấn luyện trong {episodes} tập · Đã đánh giá mỗi chính sách qua 100 lượt thử ghép cặp",
    ],
  Feasible: ["Zulässig", "Khả thi"],
  Infeasible: ["Nicht zulässig", "Không khả thi"],
  "Maximum output": ["Maximale Ausgabe", "Đầu ra tối đa"],
  "units per step": ["Einheiten pro Schritt", "đơn vị mỗi bước"],
  "Pair and Split can each carry": [
    "Pair und Split können jeweils",
    "Pair và Split có thể chuyển mỗi loại",
  ],
  " to ": [" bis ", " đến "],
  "only ": ["nur ", "chỉ "],
  "units per step.": ["Einheiten pro Schritt übertragen.", "đơn vị mỗi bước."],
  Residuals: ["Residuen", "Phần dư"],
  "The demand exceeds capacity. No steady flow satisfies all constraints.": [
    "Der Bedarf übersteigt die Kapazität. Kein stationärer Fluss erfüllt alle Bedingungen.",
    "Nhu cầu vượt quá công suất. Không có dòng ổn định nào thỏa mãn mọi ràng buộc.",
  ],
  "Explore directed paths": [
    "Gerichtete Pfade erkunden",
    "Khám phá đường đi có hướng",
  ],
  "Arrows run from a consumed token to a reaction, then to the tokens it produces. Paths ignore limits, including a zero capacity.":
    [
      "Pfeile führen von einem verbrauchten Spielstein zur Reaktion und dann zu ihren Produkten. Pfade ignorieren Grenzen, auch die Kapazität null.",
      "Mũi tên đi từ thẻ bị tiêu thụ đến phản ứng, rồi đến các thẻ được tạo ra. Đường đi bỏ qua mọi giới hạn, kể cả công suất bằng không.",
    ],
  "From token": ["Vom Spielstein", "Từ thẻ"],
  "To token": ["Zum Spielstein", "Đến thẻ"],
  "Choose two different tokens.": [
    "Wähle zwei verschiedene Spielsteine.",
    "Chọn hai thẻ khác nhau.",
  ],
  "No directed path between these tokens.": [
    "Kein gerichteter Pfad zwischen diesen Spielsteinen.",
    "Không có đường đi có hướng giữa các thẻ này.",
  ],
  Reference: ["Referenz", "Tham chiếu"],
  "Changed limits": ["Geänderte Grenzen", "Giới hạn đã thay đổi"],
  "All rates are per abstract step. If several flows work, the table shows one using the least Direct flow. A dash means no solution.":
    [
      "Alle Raten gelten pro abstraktem Schritt. Gibt es mehrere Lösungen, zeigt die Tabelle eine mit minimalem Direct-Fluss. Ein Strich bedeutet, dass es keine Lösung gibt.",
      "Mọi tốc độ đều tính theo bước trừu tượng. Nếu có nhiều nghiệm, bảng hiển thị nghiệm có dòng Direct nhỏ nhất. Dấu gạch ngang nghĩa là không có nghiệm.",
    ],
  "Flow comparison": ["Flussvergleich", "So sánh dòng"],
  Reaction: ["Reaktion", "Phản ứng"],
  "Reference limit": ["Referenzgrenze", "Giới hạn tham chiếu"],
  "Changed limit": ["Geänderte Grenze", "Giới hạn đã thay đổi"],
  "Reference flow": ["Referenzfluss", "Dòng tham chiếu"],
  "Changed flow": ["Geänderter Fluss", "Dòng đã thay đổi"],
  "Stoichiometric matrix and mass balance": [
    "Stöchiometrische Matrix und Massenbilanz",
    "Ma trận hệ số phản ứng và cân bằng khối lượng",
  ],
  "Negative entries consume tokens and positive entries produce them. A and C weigh one unit, B weighs two. Internal columns conserve mass. In and Out exchange mass with the surroundings.":
    [
      "Negative Einträge verbrauchen Spielsteine, positive erzeugen sie. A und C wiegen eine Einheit, B wiegt zwei. Interne Spalten erhalten die Masse. In und Out tauschen Masse mit der Umgebung aus.",
      "Giá trị âm tiêu thụ thẻ và giá trị dương tạo thẻ. A và C nặng một đơn vị, B nặng hai. Các cột nội bộ bảo toàn khối lượng. In và Out trao đổi khối lượng với môi trường.",
    ],
  "Stoichiometric matrix": [
    "Stöchiometrische Matrix",
    "Ma trận hệ số phản ứng",
  ],
  Token: ["Spielstein", "Thẻ"],
  "Net mass": ["Nettomasse", "Khối lượng ròng"],
  "At steady state each row times the flow vector gives zero. The residuals above show the three checks.":
    [
      "Im stationären Zustand ergibt jede Zeile multipliziert mit dem Flussvektor null. Die Residuen oben zeigen diese drei Prüfungen.",
      "Ở trạng thái ổn định, mỗi hàng nhân với vectơ dòng bằng không. Phần dư ở trên cho biết kết quả ba phép kiểm tra.",
    ],
  "Download pathway report": [
    "Pfadbericht herunterladen",
    "Tải báo cáo đường đi",
  ],
  "Use pathway graph": ["Pfadgraph verwenden", "Dùng đồ thị đường đi"],
  "Can a fictional pathway deliver enough C? Pair turns two A tokens into one B. Split turns B into two C. Direct turns one A into one C. Set a limit of zero to block a reaction while keeping its edges.":
    [
      "Kann ein fiktiver Pfad genug C liefern? Pair wandelt zwei A in ein B um. Split macht aus einem B zwei C. Direct wandelt ein A in ein C um. Eine Grenze von null sperrt eine Reaktion, behält aber ihre Kanten bei.",
      "Một đường đi giả định có thể cung cấp đủ C không? Pair đổi hai thẻ A lấy một B. Split đổi một B lấy hai C. Direct đổi một A lấy một C. Đặt giới hạn bằng không để chặn phản ứng mà vẫn giữ các cạnh.",
    ],
  "Demand for C": ["Bedarf an C", "Nhu cầu C"],
  "Reaction to change": ["Zu ändernde Reaktion", "Phản ứng cần thay đổi"],
  "New capacity": ["Neue Kapazität", "Công suất mới"],
  "Compare flows": ["Flüsse vergleichen", "So sánh dòng"],
  "Connectivity alone cannot establish a feasible flow. These token balances predict no real chemistry or physiology.":
    [
      "Die Vernetzung allein belegt keinen zulässigen Fluss. Diese Spielsteinbilanzen sagen nichts über reale Chemie oder Physiologie voraus.",
      "Chỉ dựa vào kết nối thì không thể xác nhận dòng khả thi. Cân bằng thẻ này không dự đoán hóa học hay sinh lý thực tế.",
    ],
} as const;
