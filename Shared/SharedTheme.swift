import Foundation

/// アプリで選んだテーマを Quick Look の拡張に渡す。
///
/// App Group は有料の開発者登録がないと安定して使えないため、両方のサンドボックスに
/// 例外として許可した、共通の設定ファイルを使う（Config/ の entitlements を参照）。
enum SharedTheme {
    // 開発用ビルド（LeafViewMD Dev）は識別子が別なので、設定ファイルも分ける。
    #if DEBUG
    private static let suiteName = "io.github.albumensan.LeafViewMD.Dev.shared"
    #else
    private static let suiteName = "io.github.albumensan.LeafViewMD.shared"
    #endif
    private static let defaults = UserDefaults(suiteName: suiteName)

    /// 選択中の自作 CSS の中身。空なら GitHub 風テーマだけを使う。
    static var css: String {
        get { defaults?.string(forKey: "css") ?? "" }
        set { defaults?.set(newValue, forKey: "css") }
    }

    /// Marp のスライドで使える、自作テーマの CSS。
    static var marpThemes: [String] {
        get { defaults?.stringArray(forKey: "marpThemes") ?? [] }
        set { defaults?.set(newValue, forKey: "marpThemes") }
    }

    static var plantUMLTheme: String {
        get { defaults?.string(forKey: "plantUMLTheme") ?? "" }
        set { defaults?.set(newValue, forKey: "plantUMLTheme") }
    }
}
