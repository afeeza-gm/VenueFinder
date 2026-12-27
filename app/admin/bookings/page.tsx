import { redirect } from 'next/navigation';
import { getAdminSession } from '@/lib/auth';
import { dbService } from '@/lib/db/store';
import AdminBookingsView from './AdminBookingsView';

export default async function AdminBookingsPage() {
  const session = await getAdminSession();
  if (!session) {
    redirect('/admin/login');
  }

  const venues = await dbService.getHalls();
  const bookings = await dbService.getBookings({ preloadedHalls: venues });

  return <AdminBookingsView initialBookings={bookings} venues={venues} />;
}
