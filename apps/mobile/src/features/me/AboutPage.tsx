import { instanceQuery, useApi } from "@agenteschat/client";
import { FORK_NOTICE, LICENSE_URL, PUBLIC_SOURCE_URL } from "@agenteschat/client/lib/about";
import { errorText } from "@agenteschat/client/lib/errors";
import { shownAddress } from "@agenteschat/client/lib/sites";
import { DOCS_SITE } from "@agenteschat/i18n/docs";
import { useQuery } from "@tanstack/react-query";
import { Trans, useTranslation } from "react-i18next";
import { StyleSheet } from "react-native";
import { GroupedFooter, GroupedList, GroupedRow, Text } from "@/ui";
import { openPage } from "../ai/parts";
import { Gap } from "../settings/parts";
import { UpdateSection } from "../updates/UpdateSection";
import { Page } from "./parts";

const link = (href: string) => (
  <Text variant="footnote" accessibilityRole="link" style={styles.link} onPress={() => openPage(href)} />
);

/**
 * Sobre o LazyAgents, pushed from Você: AGPL-3.0's Appropriate Legal Notices and the attribution the license's
 * section 7(b) term in NOTICE requires. Shown on every self-hosted server, with no setting that hides it (`showsAbout`).
 */
export function AboutPage() {
  const { t } = useTranslation();
  const api = useApi();
  const instance = useQuery(instanceQuery(api));
  const source = instance.data?.sourceUrl ?? PUBLIC_SOURCE_URL;
  return (
    <Page title={t("settings.section.about")}>
      <Gap />
      <UpdateSection />
      <GroupedList>
        <GroupedRow
          label={t("settings.about.version")}
          value={instance.data?.version ?? (instance.isError ? t("mobile.common.retry") : "…")}
          {...(instance.isError && !instance.data
            ? { sub: errorText(t, instance.error), onPress: () => void instance.refetch() }
            : {})}
        />
        <GroupedRow
          label={t("settings.about.source")}
          value={shownAddress(source)}
          chevron
          onPress={() => openPage(source)}
        />
      </GroupedList>
      <GroupedFooter>
        <Trans i18nKey="settings.about.basedOn" components={{ site: link(DOCS_SITE) }} />
        {"\n\n"}
        <Trans i18nKey="settings.about.license" components={{ license: link(LICENSE_URL) }} />
        {"\n\n"}
        {t("settings.about.copyright")}
        {"\n\n"}
        {FORK_NOTICE}
      </GroupedFooter>
    </Page>
  );
}

const styles = StyleSheet.create({
  link: { textDecorationLine: "underline" },
});
