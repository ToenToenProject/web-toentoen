import { TeamHero } from '@/components/team/TeamHero';
import { InteractiveTeam } from '@/components/team/InteractiveTeam';
import { BASE_URL } from '@/constants/api/admin/login';
import { TEAM_DATA, type TeamMember } from '@/constants/team';

export const revalidate = 60;

async function getInitialTeamMembers(): Promise<TeamMember[]> {
  try {
    const res = await fetch(`${BASE_URL}/users/public-team`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) return TEAM_DATA;
    const json = await res.json();
    if (json?.success && Array.isArray(json.data) && json.data.length > 0) {
      return json.data as TeamMember[];
    }
    return TEAM_DATA;
  } catch {
    return TEAM_DATA;
  }
}

export default async function TeamPage() {
  const initialMembers = await getInitialTeamMembers();

  return (
    <div className="flex w-full flex-col">
      <TeamHero />
      <InteractiveTeam initialMembers={initialMembers} />
    </div>
  );
}
