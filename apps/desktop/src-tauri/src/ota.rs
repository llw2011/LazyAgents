//! Only the signed universal Mac bundle published for this exact release can be installed.
//! The public manifest URL and signature verification key live in tauri.conf.json.

pub(crate) fn check_bundle(version: &str, url: &str) -> Result<(), String> {
    let expected = format!(
        "{}download/v{version}/lazyagents_{version}_universal.app.tar.gz",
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
        let url = "https://github.com/llw2011/LazyAgents/releases/download/v1.2.3-beta.4/lazyagents_1.2.3-beta.4_universal.app.tar.gz";
        let version = "1.2.3-beta.4";
        assert!(check_bundle(version, url).is_ok());
        assert!(check_bundle("1.2.3", url).is_err());
        assert!(check_bundle(version, &url.replace("github.com", "github.com.example.org")).is_err());
        assert!(check_bundle(version, &url.replace("llw2011", "other")).is_err());
        assert!(check_bundle(version, &format!("{url}?other")).is_err());
    }
}
