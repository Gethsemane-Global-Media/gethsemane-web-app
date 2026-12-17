import React from 'react';
import { NotificationIcon } from './icons/NotificationIcon';
import { CloseIcon } from './icons/CloseIcon';
import { ServiceReminderSlot } from '../hooks/useServiceReminder';

interface ServiceReminderBannerProps {
  slot: ServiceReminderSlot;
  onDismiss: () => void;
}

const ServiceReminderBanner: React.FC<ServiceReminderBannerProps> = ({ slot, onDismiss }) => (
  <div className="mx-6 mb-2 bg-white border border-brand-green/30 rounded-2xl p-4 flex items-center gap-3 shadow-sm">
    <div className="w-10 h-10 rounded-full bg-brand-green/10 text-brand-green flex items-center justify-center shrink-0">
      <NotificationIcon size={20} />
    </div>
    <div className="flex-grow min-w-0">
      <p className="text-brand-dark font-semibold text-sm">{slot.title} today</p>
      <p className="text-brand-secondary text-xs mt-0.5 truncate">
        Starts at {slot.timeLabel}. Prepare your heart for worship.
      </p>
    </div>
    <button
      onClick={onDismiss}
      className="shrink-0 text-brand-secondary p-1 -mr-1"
      aria-label="Dismiss service reminder"
    >
      <CloseIcon size={18} />
    </button>
  </div>
);

export default ServiceReminderBanner;
