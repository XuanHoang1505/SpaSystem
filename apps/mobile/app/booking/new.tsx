import { NewBookingScreen } from '@/features/bookings';
import { useLocalSearchParams } from 'expo-router';

export default function Screen() {
  const { slotRevision } = useLocalSearchParams<{ slotRevision?: string }>();
  return <NewBookingScreen key={slotRevision} />;
}
