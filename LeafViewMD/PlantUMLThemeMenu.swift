import SwiftUI

/// 表示メニューの「PlantUML のテーマ」。PlantUML に付属するテーマから選ぶ。
struct PlantUMLThemeMenu: View {
    static let selectionKey = "plantUMLTheme"

    private static let names: [String] = {
        guard let url = Bundle.main.url(forResource: "plantuml-themes", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let names = try? JSONDecoder().decode([String].self, from: data) else { return [] }
        return names
    }()

    @AppStorage(selectionKey) private var selection = ""

    /// 選んであったテーマが同梱されなくなったときは「なし」に戻す。残すと、すべての図がエラーになる。
    static func resetMissingSelection() {
        guard let saved = UserDefaults.standard.string(forKey: selectionKey),
              !names.isEmpty, !names.contains(saved) else { return }
        UserDefaults.standard.removeObject(forKey: selectionKey)
    }

    var body: some View {
        Picker("PlantUML のテーマ", selection: $selection) {
            Text("なし（外観に合わせる）").tag("")
            Divider()
            ForEach(Self.names, id: \.self) { Text($0).tag($0) }
        }
    }
}
