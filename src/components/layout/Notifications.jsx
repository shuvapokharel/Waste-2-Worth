
import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  Bell,
  BellOff,
  ShoppingBag,
  HeartHandshake,
  Star,
  Sparkles,
  X,
  CheckCheck,
  Trash2,
} from 'lucide-react';

import { motion, AnimatePresence } from 'framer-motion';

import { useStore, useMe } from '../../store/useStore';
import { timeAgo, dayGroup } from '../../lib/domain';

// Notification types and their corresponding icons
const KIND = {
  order: [ShoppingBag, 'k-order'],
  donation: [HeartHandshake, 'k-donation'],
  review: [Star, 'k-review'],
  system: [Sparkles, 'k-system'],
};

export default function Notifications() {
  const me = useMe();

  const all = useStore((s) => s.db.notifs);

  const {
    readNotif,
    readAll,
    dismissNotif,
    clearNotifs,
  } = useStore();

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('all');

  const nav = useNavigate();
  const box = useRef(null);

  // Get notifications belonging to the logged-in user
  const mine = all.filter((n) => n.uid === me.id);

  // Count unread notifications
  const unreadCount = mine.filter((n) => !n.read).length;

  // Filter notifications based on the selected tab
  const filteredNotifications =
    tab === 'unread'
      ? mine.filter((n) => !n.read)
      : mine;

  // Group notifications by date
  const groups = ['Today', 'Yesterday', 'Earlier']
    .map((group) => [
      group,
      filteredNotifications.filter(
        (n) => dayGroup(n.ts) === group
      ),
    ])
    .filter(([, items]) => items.length);

  // Close notification panel when clicking outside or pressing Escape
  useEffect(() => {
    if (!open) return;

    const handleOutsideClick = (e) => {
      if (box.current && !box.current.contains(e.target)) {
        setOpen(false);
      }
    };

    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  // Mark notification as read and navigate to its destination
  const go = (notification) => {
    readNotif(notification.id);
    setOpen(false);

    if (notification.to) {
      nav(notification.to);
    }
  };

  return (
    <div className="notif" ref={box}>
      {/* Notification bell */}
      <button
        className="icon"
        aria-label={`Notifications, ${unreadCount} unread`}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Bell size={18} />

        {unreadCount > 0 && (
          <span className="badge">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Notification panel */}
      <AnimatePresence>
        {open && (
          <motion.div
            className="np"
            role="dialog"
            aria-label="Notifications"
            initial={{
              opacity: 0,
              y: -8,
              scale: 0.97,
            }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
            }}
            exit={{
              opacity: 0,
              y: -8,
              scale: 0.97,
            }}
            transition={{ duration: 0.15 }}
          >
            {/* Panel header */}
            <div className="np-h">
              <h4>Notifications</h4>

              {unreadCount > 0 && (
                <span className="chip">
                  {unreadCount} new
                </span>
              )}

              <button
                className="lnk"
                disabled={!unreadCount}
                onClick={readAll}
              >
                <CheckCheck size={14} />
                Mark all read
              </button>
            </div>

            {/* All and unread tabs */}
            <div className="np-tabs" role="tablist">
              {[
                ['all', 'All', mine.length],
                ['unread', 'Unread', unreadCount],
              ].map(([key, label, count]) => (
                <button
                  key={key}
                  role="tab"
                  aria-selected={tab === key}
                  className={tab === key ? 'on' : ''}
                  onClick={() => setTab(key)}
                >
                  {label}
                  <i>{count}</i>
                </button>
              ))}
            </div>

            {/* Notification list */}
            <div className="np-list">
              {!filteredNotifications.length && (
                <div className="np-empty">
                  <span>
                    <BellOff size={26} />
                  </span>

                  <b>
                    {tab === 'unread'
                      ? 'You are all caught up'
                      : 'No notifications yet'}
                  </b>

                  <small>
                    {tab === 'unread'
                      ? 'New activity will show up here.'
                      : 'Orders, donations and reviews will appear here.'}
                  </small>
                </div>
              )}

              {/* Display notifications by date */}
              {groups.map(([group, items]) => (
                <div key={group}>
                  <div className="np-g">{group}</div>

                  {items.map((notification) => {
                    const [Icon, iconClass] =
                      KIND[notification.kind] || KIND.system;

                    return (
                      <div
                        key={notification.id}
                        className={
                          'ni' +
                          (notification.read ? '' : ' un')
                        }
                        role="button"
                        tabIndex={0}
                        onClick={() => go(notification)}
                        onKeyDown={(e) =>
                          e.key === 'Enter' &&
                          go(notification)
                        }
                      >
                        {/* Notification icon */}
                        <span className={'ni-i ' + iconClass}>
                          <Icon size={18} />
                        </span>

                        {/* Notification content */}
                        <div className="grow">
                          <b>{notification.title}</b>

                          <p>{notification.text}</p>

                          <small>
                            {timeAgo(notification.ts)}
                          </small>
                        </div>

                        {/* Unread indicator */}
                        {!notification.read && (
                          <span
                            className="dot"
                            aria-label="Unread"
                          />
                        )}

                        {/* Dismiss notification */}
                        <button
                          className="dis"
                          aria-label="Dismiss notification"
                          onClick={(e) => {
                            e.stopPropagation();
                            dismissNotif(notification.id);
                          }}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>

            {/* Panel footer */}
            {!!mine.length && (
              <div className="np-f">
                <button
                  className="lnk"
                  onClick={clearNotifs}
                >
                  <Trash2 size={14} />
                  Clear all
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
