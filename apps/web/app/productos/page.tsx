import { headers } from 'next/headers';
import { requireAdmin } from '../../lib/admin-session';
import { notFound } from 'next/navigation';
import { AppShell } from '../../components/AppShell';
import { ProductsHubClient } from '../../components/ProductsHubClient';
import { ProductsWorkspace } from '../../components/ProductsWorkspace';
import { parseSafeCatalogTab } from '../../lib/catalog-contract';
import { isContractSalesAuthorizedServer } from '../../lib/contract-sales-server';
import { isMlIntegrationAuthorizedServer } from '../../lib/ml-integration-server';
import {
  currentAppEnv,
  isLabAuthorizedEnv,
  loadLabListingRules,
} from '../../lib/lab-client';
import {
  dedupeListingRules,
  parseGuideRuleParam,
  parsePersonalizationRuleParam,
} from '../../lib/product-rules';

export const dynamic = 'force-dynamic';

export default async function ProductosPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  if (!isLabAuthorizedEnv()) {
    notFound();
  }

  const [raw, requestHeaders] = await Promise.all([searchParams, headers()]);
  const pick = (key: string): string | null => {
    const val = raw[key];
    return typeof val === 'string' ? val : null;
  };

  const q = pick('q') ?? '';
  const personalization = parsePersonalizationRuleParam(pick('personalization'));
  const guide = parseGuideRuleParam(pick('guide'));
  const selectedId = pick('selected');

  const appEnv = currentAppEnv();
  const mlIntegrationEnabled = isMlIntegrationAuthorizedServer(requestHeaders);
  const contractCatalogEnabled = isContractSalesAuthorizedServer(requestHeaders);
  const initialTab = parseSafeCatalogTab(pick, contractCatalogEnabled);
  const shouldLoadLabAtSsr = !contractCatalogEnabled || initialTab === 'lab';

  const rulesRes = shouldLoadLabAtSsr ? await loadLabListingRules() : null;

  return (
    <AppShell
      appEnv={appEnv}
      labEnabled
      mlIntegrationEnabled={mlIntegrationEnabled}
      variant="products"
    >
      {contractCatalogEnabled ? (
        <ProductsHubClient
          appEnv={appEnv}
          contractCatalogEnabled={contractCatalogEnabled}
          initialTab={initialTab}
          initialLabData={
            rulesRes
              ? {
                  rules: rulesRes.ok ? dedupeListingRules(rulesRes.result.data) : [],
                  source: rulesRes.ok ? rulesRes.result.source : null,
                  error: rulesRes.ok ? null : rulesRes.error,
                }
              : null
          }
        />
      ) : (
        <ProductsWorkspace
          appEnv={appEnv}
          initialRules={rulesRes && rulesRes.ok ? dedupeListingRules(rulesRes.result.data) : []}
          initialSource={rulesRes && rulesRes.ok ? rulesRes.result.source : null}
          initialError={rulesRes && !rulesRes.ok ? rulesRes.error : null}
          initialFilters={{ q, personalization, guide }}
          initialSelectedId={selectedId}
        />
      )}
    </AppShell>
  );
}
