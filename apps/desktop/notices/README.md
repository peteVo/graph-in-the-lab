# Supplementary Rust notices

The packaging script reads each target's Cargo metadata and includes license, licence, copying and notice files. These supplements cover crates whose published packages omit the repository-level text. Update the version mapping in `scripts/package_desktop.py` only after checking a new package.

| Crate | Text and source |
| --- | --- |
| alloc-stdlib 0.3.0 | [BSD-3-Clause](https://github.com/dropbox/rust-alloc-no-stdlib/blob/0a81fd6928ea3b33c8cd484aa4575d50ffb98012/LICENSE) |
| dlopen2 0.8.2 and dlopen2_derive 0.4.3 | [MIT](https://github.com/OpenByteDev/dlopen2/blob/cc80e4a0a90d499b677fdf7743699b4b3a43a989/LICENSE) |
| libappindicator-sys 0.10.0 | MIT from the sibling [libappindicator 0.10.0](https://crates.io/crates/libappindicator/0.10.0) package at the same revision `d9cfa26a20f9f1f91869d0253acd7d5adeda9999` |
| selectors 0.41.0 | [MPL 2.0](https://www.mozilla.org/en-US/MPL/2.0/) from the installed SPDX license collection. [Unmodified source](https://github.com/servo/stylo/tree/34d25f741765a0bdb894f8271852e633299352d8/selectors) |
| webview2-com and webview2-com-sys 0.39.1, webview2-com-macros 0.8.1 | Identical MIT texts from [the bindings](https://github.com/wravery/webview2-rs/blob/edc2caf886175ccaebe86078c9cfe1ae2a187328/LICENSE) and [the macros](https://github.com/wravery/webview2-rs/blob/dffa41a8a46d3f5565eefbff2de57d38d399f158/LICENSE). These texts cover the Rust wrapper. |
| WebView2LoaderStatic.lib | The [binding generator](https://github.com/wravery/webview2-rs/blob/edc2caf886175ccaebe86078c9cfe1ae2a187328/crates/update-bindings/src/main.rs) uses Microsoft.Web.WebView2 1.0.3800.47. The [Microsoft SDK notice](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3800.47/License) accompanies the Windows bindings. |
