import { motion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Flame,
  PackageCheck,
  Shirt,
  Sparkles,
  Truck,
  XCircle,
} from 'lucide-react';
import { normalizeOrderStatus, ORDER_STATUS_META, type OrderStatus } from '../../shared/domain';

interface StatusIndicatorProps {
  status: OrderStatus | string;
  compact?: boolean;
}

const TONE_TEXT: Record<string, string> = {
  neutral: 'text-[#42526E]',
  info: 'text-[#082452]',
  warning: 'text-[#92400E]',
  success: 'text-[#166534]',
  danger: 'text-[#991B1B]',
};

export function StatusIndicator({ status, compact = false }: StatusIndicatorProps) {
  const canonicalStatus = normalizeOrderStatus(status);
  const meta = ORDER_STATUS_META[canonicalStatus] ?? ORDER_STATUS_META.pesanan_diterima;
  const colorClass = TONE_TEXT[meta.tone] ?? TONE_TEXT.neutral;

  const renderIcon = () => {
    const cls = 'w-4 h-4 shrink-0';
    switch (canonicalStatus) {
      case 'pesanan_diterima':
        return <Clock className={cls} aria-hidden="true" />;
      case 'menunggu_penjemputan':
        return <Truck className={cls} aria-hidden="true" />;
      case 'sedang_dicuci':
        return <Sparkles className={cls} aria-hidden="true" />;
      case 'sedang_dikeringkan':
        return <Flame className={cls} aria-hidden="true" />;
      case 'sedang_disetrika':
        return <Shirt className={cls} aria-hidden="true" />;
      case 'siap_diambil_dikirim':
        return <PackageCheck className={cls} aria-hidden="true" />;
      case 'selesai':
        return <CheckCircle2 className={cls} aria-hidden="true" />;
      case 'dibatalkan':
        return <XCircle className={cls} aria-hidden="true" />;
      default:
        return <AlertCircle className={cls} aria-hidden="true" />;
    }
  };

  return (
    <motion.span
      key={canonicalStatus}
      initial={{ opacity: 0, x: -4 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.25 }}
      className={`inline-flex items-center gap-1.5 font-semibold whitespace-nowrap ${
        compact ? 'text-xs' : 'text-sm'
      } ${colorClass}`}
    >
      {renderIcon()}
      <span>{meta.label}</span>
    </motion.span>
  );
}
