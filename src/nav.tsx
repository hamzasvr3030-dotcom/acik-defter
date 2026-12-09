// Uygulama içi gezinme: dört sekme ve üstüne açılan ekran yığını.

import { createContext, useContext } from 'react';
import { ISODate } from './lib/dates';

export type Tab = 'week' | 'today' | 'month' | 'notes';

export type Route =
  | { name: 'day'; date: ISODate }
  | { name: 'weeknote'; key: ISODate; title: string }
  | { name: 'note'; id: string }
  | { name: 'search' }
  | { name: 'settings' }
  | { name: 'recurrences' }
  | { name: 'backup' }
  | { name: 'design' }
  | { name: 'pin' }
  | { name: 'calendar' }
  | { name: 'privacy' }
  | { name: 'year' }
  | { name: 'important' }
  | { name: 'review'; date: ISODate }
  | { name: 'categories' }
  | { name: 'templates' }
  | { name: 'program' }
  | { name: 'school' }
  | { name: 'kopru' };

export interface Nav {
  tab: Tab;
  setTab: (t: Tab) => void;
  push: (r: Route) => void;
  pop: () => void;
  /** Hafta sayfasının gösterdiği haftadan bir gün. */
  anchor: ISODate;
  setAnchor: (d: ISODate) => void;
  /** Yığını kapatıp verilen günün haftasını açar. */
  showWeek: (d: ISODate) => void;
}

export const NavContext = createContext<Nav>(null as unknown as Nav);
export const useNav = () => useContext(NavContext);
