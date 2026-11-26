
import {
  LayoutDashboard,
  Package,
  ClipboardList,
  HeartHandshake,
  Search,
  ShoppingBag,
  Gift,
  Inbox,
  CalendarClock,
  SlidersHorizontal,
  Store,
} from 'lucide-react';

import BDash from '../features/business/Dashboard';
import BList from '../features/business/Listings';

import ODash from '../features/org/Dashboard';

export const ROLES = [
  ['business', 'Business', Store],
  ['customer', 'Customer', ShoppingBag],
  ['org', 'Organization', HeartHandshake],
];

export const NAV = {
  business: [
    {
      path: 'dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
      el: BDash,
    },
    {
      path: 'listings',
      label: 'My Listings',
      icon: Package,
      el: BList,
    },
    {
      path: 'orders',
      label: 'Orders',
      icon: ClipboardList,
      el: BOrd,
    },
    {
      path: 'donations',
      label: 'Donations',
      icon: HeartHandshake,
      el: BDon,
    },
  ],

  customer: [
    {
      path: 'explore',
      label: 'Explore Food',
      icon: Search,
      el: CExp,
    },
    {
      path: 'orders',
      label: 'My Orders',
      icon: ShoppingBag,
      el: COrd,
    },
    {
      path: 'rewards',
      label: 'Rewards & Impact',
      icon: Gift,
      el: CRew,
    },
  ],

  org: [
    {
      path: 'dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
      el: ODash,
    },
    {
      path: 'feed',
      label: 'Available Donations',
      icon: Inbox,
      el: OFeed,
    },
    {
      path: 'collections',
      label: 'Collections',
      icon: CalendarClock,
      el: OCol,
    },
    {
      path: 'requirements',
      label: 'Requirements',
      icon: SlidersHorizontal,
      el: OReq,
    },
  ],
};
