//! Only this system's signed bundle published for this exact release can be installed: the universal Mac app or
//! the Windows x64 installer.
//! The public manifest URL and signature verification key live in tauri.conf.json.

/// The end of the release file this system's app updates from.
#[cfg(windows)]
const BUNDLE: &str = "x64-setup.exe";
#[cfg(not(windows))]
const BUNDLE: &str = "universal.app.tar.gz";

pub(crate) fn check_bundle(version: &str, url: &str) -> Result<(), String> {
    let expected = format!(
        "{}download/v{version}/lazyagents_{version}_{BUNDLE}",
        crate::FORK_RELEASES
    );
    if url != expected {
        return Err("unexpected LazyAgents update address".into());
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_only_the_exact_release_and_filename() {
        let url = format!(
            "https://github.com/llw2011/LazyAgents/releases/download/v1.2.3-beta.4/lazyagents_1.2.3-beta.4_{BUNDLE}"
        );
        let url = url.as_str();
        let version = "1.2.3-beta.4";
        let other = if BUNDLE.ends_with(".exe") { "universal.app.tar.gz" } else { "x64-setup.exe" };
        assert!(check_bundle(version, &url.replace(BUNDLE, other)).is_err());
        assert!(check_bundle(version, url).is_ok());
        assert!(check_bundle("1.2.3", url).is_err());
        assert!(check_bundle(version, &url.replace("github.com", "github.com.example.org")).is_err());
        assert!(check_bundle(version, &url.replace("llw2011", "other")).is_err());
        assert!(check_bundle(version, &format!("{url}?other")).is_err());
    }
}
