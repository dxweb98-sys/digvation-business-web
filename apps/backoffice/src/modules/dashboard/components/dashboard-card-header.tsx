import { DCardLink } from '@digvation/ui';
import { useNavigate } from 'react-router';

import { useDashboardI18n } from '../dashboard-i18n';

/** "Lihat semua" link for a card header (`DChartFrame` `action`); undefined hides it. */
export function useSeeAllLink(href: string | undefined) {
  const navigate = useNavigate();
  const { text } = useDashboardI18n();
  return href ? <DCardLink onClick={() => navigate(href)}>{text('seeAll')}</DCardLink> : undefined;
}
