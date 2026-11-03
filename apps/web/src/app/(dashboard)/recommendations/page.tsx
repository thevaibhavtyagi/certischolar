import { RecommendationsWorkspace } from '@/components/recommendations/recommendations-workspace';

export const metadata = {
  title: 'Scholarship Recommendations | CertiScholar',
  description: 'AI-guided explainable scholarship recommendations synthesized from your academic and verified records',
};

export default function RecommendationsPage() {
  return <RecommendationsWorkspace />;
}
