//! Remove the Cloud address beta.1 saved before this fork removed Cloud hosting (FORK.md).
//! This is only a migration of saved settings, never a default or a connection destination.

const RETIRED_SERVER: &str = "https://app.agentes.chat";

pub fn migrate(current: &mut Option<String>, servers: &mut Vec<String>) {
    servers.retain(|server| server != RETIRED_SERVER);
    if current.as_deref() == Some(RETIRED_SERVER) {
        // Let the welcome screen discover a local server or ask for one; do not select another remote.
        *current = None;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cloud_only_settings_return_to_server_discovery() {
        let mut current = Some(RETIRED_SERVER.into());
        let mut servers = vec![RETIRED_SERVER.into()];
        migrate(&mut current, &mut servers);
        assert_eq!(current, None);
        assert!(servers.is_empty());
    }

    #[test]
    fn a_chosen_self_hosted_server_and_its_order_are_preserved() {
        let local = "http://127.0.0.1:4310".to_string();
        let remote = "https://chat.example.org".to_string();
        let mut current = Some(local.clone());
        let mut servers = vec![remote.clone(), RETIRED_SERVER.into(), local.clone()];
        migrate(&mut current, &mut servers);
        assert_eq!(current, Some(local.clone()));
        assert_eq!(servers, vec![remote, local]);
    }

    #[test]
    fn retiring_the_current_server_does_not_choose_another_remote() {
        let mut current = Some(RETIRED_SERVER.into());
        let mut servers = vec![RETIRED_SERVER.into(), "https://chat.example.org".into()];
        migrate(&mut current, &mut servers);
        assert_eq!(current, None);
        assert_eq!(servers, vec!["https://chat.example.org"]);
        migrate(&mut current, &mut servers);
        assert_eq!(current, None);
        assert_eq!(servers, vec!["https://chat.example.org"]);
    }

    #[test]
    fn only_the_exact_retired_default_is_removed() {
        let explicit = format!("{RETIRED_SERVER}:8443");
        let similar = format!("{RETIRED_SERVER}.example.org");
        let mut current = Some(similar.clone());
        let mut servers = vec![explicit.clone(), similar.clone()];
        migrate(&mut current, &mut servers);
        assert_eq!(current, Some(similar.clone()));
        assert_eq!(servers, vec![explicit, similar]);
    }

    #[test]
    fn first_run_and_repeated_migration_are_no_ops() {
        let mut current = None;
        let mut servers = vec![];
        migrate(&mut current, &mut servers);
        migrate(&mut current, &mut servers);
        assert_eq!(current, None);
        assert!(servers.is_empty());
    }
}
