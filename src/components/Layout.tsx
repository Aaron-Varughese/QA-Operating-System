import { Outlet, NavLink } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { logout } from '../firebase';
import { LayoutDashboard, Bug, Mic, GitMerge, LogOut, User } from 'lucide-react';

export const Layout = () => {
  const { user, userRole } = useAuth();

  const navItems = [
    { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/bugs', icon: Bug, label: 'Bug Tracker' },
    { to: '/verbal', icon: Mic, label: 'Verbal Intake' },
    { to: '/traceability', icon: GitMerge, label: 'Traceability' },
  ];

  return (
    <div className="flex h-screen bg-slate-50 font-sans">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col border-r border-slate-800">
        <div className="p-6">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-indigo-500 rounded-lg flex items-center justify-center shadow-sm">
              <Bug className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white tracking-tight leading-none">QA OS</h1>
              <p className="text-[10px] text-slate-400 uppercase tracking-widest mt-1 font-medium">Command Center</p>
            </div>
          </div>
        </div>
        
        <nav className="flex-1 px-4 space-y-1.5 mt-4">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 ${
                  isActive 
                    ? 'bg-indigo-500/10 text-indigo-400 font-medium' 
                    : 'hover:bg-slate-800/50 hover:text-white'
                }`
              }
            >
              <item.icon className={`w-5 h-5 ${window.location.pathname === item.to ? 'text-indigo-400' : 'text-slate-500'}`} />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-800/50 m-4 rounded-2xl bg-slate-800/30">
          <div className="flex items-center gap-3 px-2 py-2 mb-2">
            <div className="w-9 h-9 rounded-full bg-slate-700 flex items-center justify-center text-white overflow-hidden border border-slate-600">
              {user?.photoURL ? (
                <img src={user.photoURL} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                <User className="w-4 h-4" />
              )}
            </div>
            <div className="overflow-hidden flex-1">
              <p className="text-sm font-medium text-white truncate">{user?.displayName || 'User'}</p>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider font-medium">{userRole?.replace('_', ' ') || 'Guest'}</p>
            </div>
          </div>
          <button
            onClick={logout}
            className="flex items-center justify-center gap-2 px-3 py-2 w-full text-center text-sm font-medium text-slate-400 hover:text-white hover:bg-slate-700/50 rounded-xl transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto bg-slate-50/50">
        <div className="p-8 max-w-7xl mx-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
};
