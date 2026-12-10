// src/components/layout/Header.jsx
import React, { useEffect, useState } from 'react';
import { Sliders, Home, Info, Library, HelpCircle, Menu, X } from 'lucide-react';
import { Tooltip } from '../../ui';
import { Link, useLocation } from 'react-router-dom';
import { cn } from '../../../lib/utils';

const Header = ({ onShowTour }) => {
  const location = useLocation();

  const menuItems = [
    { name: 'Home', path: '/', icon: <Home className="h-4 w-4" /> },
    { name: 'Archive', path: '/library', icon: <Library className="h-4 w-4" /> },
    { name: 'Create Story', path: '/parameters', icon: <Sliders className="h-4 w-4" /> },
    { name: 'About', path: '/about', icon: <Info className="h-4 w-4" /> },
  ];

  // Phone: a menu button that opens the pages full screen (no Create Story or tour on a phone)
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => { setMenuOpen(false); }, [location.pathname]);
  const phoneItems = [
    { name: 'Home', path: '/' },
    { name: 'Archive', path: '/library' },
    { name: 'About', path: '/about' }
  ];

  return (
    <>
    <div className="md:hidden fixed top-0 left-0 right-0 z-50 flex h-14 items-center justify-between border-b border-border/60 bg-background/90 px-4 backdrop-blur">
      <Link to="/" className="text-[17px] font-semibold text-primary">Futures of Hope</Link>
      <button
        type="button"
        onClick={() => setMenuOpen((o) => !o)}
        className="flex h-10 w-10 items-center justify-center rounded-full border border-border text-foreground"
        aria-label={menuOpen ? 'Close the menu' : 'Open the menu'}
        aria-expanded={menuOpen}
      >
        {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>
    </div>
    {menuOpen && (
      <nav className="md:hidden fixed inset-x-0 top-14 bottom-0 z-50 bg-background px-6 pt-6" aria-label="Pages">
        {phoneItems.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            onClick={() => setMenuOpen(false)}
            className={cn(
              'block border-b border-border py-4 text-[22px] font-semibold',
              location.pathname === item.path ? 'text-primary' : 'text-foreground'
            )}
          >
            {item.name}
          </Link>
        ))}
      </nav>
    )}
    <header className="hidden md:block fixed top-0 left-0 right-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="flex h-14 items-center justify-between px-6 w-full">
        {/* Logo with Tooltip */}
        <Tooltip
          content="Stories from futures untold"
          position="right"
        >
          <Link to="/" className="font-medium text-lg text-primary">
            Futures of Hope
          </Link>
        </Tooltip>

        {/* Navigation Items */}
        <nav className="flex items-center space-x-4">
          {menuItems.map((item) => (
            <Tooltip key={item.path} content={item.name} position="bottom">
              <Link
                to={item.path}
                className={cn(
                  "flex items-center px-3 py-2 text-sm font-medium transition-colors",
                  "hover:bg-accent hover:text-accent-foreground",
                  "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
                  location.pathname === item.path
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground"
                )}
              >
                <span className="flex items-center">
                  {item.icon}
                  <span className="ml-2 hidden sm:inline">{item.name}</span>
                </span>
              </Link>
            </Tooltip>
          ))}
          
          {/* Help/Tour Button */}
          <Tooltip content="Take a guided tour" position="bottom">
            <button
              onClick={onShowTour}
              className={cn(
                "flex items-center px-3 py-2 text-sm font-medium transition-colors",
                "hover:bg-accent hover:text-accent-foreground",
                "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
                "text-muted-foreground"
              )}
            >
              <span className="flex items-center">
                <HelpCircle className="h-4 w-4" />
                <span className="ml-2 hidden sm:inline">Help</span>
              </span>
            </button>
          </Tooltip>
        </nav>
      </div>
    </header>
    </>
  );
};

export default Header;