import { redirect } from 'next/navigation';
import { getAdminSession } from '@/lib/auth';
import { dbService } from '@/lib/db/store';
import SettingsView from './SettingsView';

export default async function AdminSettingsPage() {
  const session = await getAdminSession();
  if (!session) {
    redirect('/admin/login');
  }

  const [halls, settings] = await Promise.all([
    dbService.getHalls(),
    dbService.getSettings(),
  ]);

  const hall = halls[0];
  if (!hall) {
    redirect('/admin/venues');
  }

  return <SettingsView hall={hall} halls={halls} settings={settings} />;
}
