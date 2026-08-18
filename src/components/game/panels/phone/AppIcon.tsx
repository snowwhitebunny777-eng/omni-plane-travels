interface AppIconProps {
  label: string;
  icon: string;
  color: string;
  onClick: () => void;
}

export function AppIcon({ label, icon, color, onClick }: AppIconProps) {
  return (
    <div
      onClick={onClick}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '4px',
        cursor: 'pointer',
        padding: '6px 0',
        transition: 'transform 0.15s',
      }}
      onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.05)'; }}
      onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
    >
      <div style={{
        width: '56px',
        height: '56px',
        borderRadius: '14px',
        background: `linear-gradient(135deg, ${color}, ${color}dd)`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '28px',
        boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
        transition: 'all 0.2s',
      }}>
        {icon}
      </div>
      <span style={{
        fontSize: '11px',
        color: '#fff',
        textShadow: '0 1px 8px rgba(0,0,0,0.6)',
        fontWeight: '500',
      }}>
        {label}
      </span>
    </div>
  );
}