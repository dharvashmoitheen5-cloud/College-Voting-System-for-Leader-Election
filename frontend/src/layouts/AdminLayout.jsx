import React from 'react';
import { Outlet } from 'react-router-dom';
import {
  CalendarCheck2,
  ClipboardList,
  FileSpreadsheet,
  LayoutDashboard,
  Shield,
  Users,
  UserCheck,
} from 'lucide-react';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import GlassySidebar from '../components/layout/GlassySidebar';

const ADMIN_NAV = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/elections', label: 'Elections & Posts', icon: CalendarCheck2 },
  { to: '/admin/candidates', label: 'Candidates', icon: UserCheck },
  { to: '/admin/students', label: 'Manage Students', icon: Users },
  { to: '/admin/students/upload', label: 'Upload CSV', icon: FileSpreadsheet },
  { to: '/admin/admins', label: 'Administrators', icon: Shield },
  { to: '/admin/audit', label: 'Audit Logs', icon: ClipboardList },
];

export default function AdminLayout() {
  return (
    <div className="app-shell">
      <Navbar />
      <div className="admin-shell">
        <GlassySidebar
          title="Election Officer"
          subtitle="Admin Console"
          items={ADMIN_NAV}
        />
        <main className="admin-main">
          <Outlet />
        </main>
      </div>
      <Footer />
    </div>
  );
}
