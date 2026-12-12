import { requireAdmin } from '../../lib/admin-session';
import { notFound } from 'next/navigation';
import { AppShell } from '../../components/AppShell';
import { ProductsWorkspace } from '../../components/ProductsWorkspace';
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

  const raw = await searchParams;
  const pick = (key: string): string | null => {
    const val = raw[key];
    return typeof val === 'string' ? val : null;
  };

  const q = pick('q') ?? '';
  const personalization = parsePersonalizationRuleParam(pick('personalization'));
  const guide = parseGuideRuleParam(pick('guide'));
  const selectedId = pick('selected');

  const rulesRes = await loadLabListingRules();
  const appEnv = currentAppEnv();

  return (
    <AppShell appEnv={appEnv} labEnabled variant="products">
      <ProductsWorkspace
        appEnv={appEnv}
        initialRules={rulesRes.ok ? dedupeListingRules(rulesRes.result.data) : []}
        initialSource={rulesRes.ok ? rulesRes.result.source : null}
        initialError={rulesRes.ok ? null : rulesRes.error}
        initialFilters={{ q, personalization, guide }}
        initialSelectedId={selectedId}
      />
    </AppShell>
  );
}
