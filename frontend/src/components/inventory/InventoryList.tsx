import { InventoryItem } from '@/types/api';
import { useLanguage } from '@/hooks/use-language';

export default function InventoryList({ items }: { items: InventoryItem[] }) {
  const { t } = useLanguage();
  return (
    <table>
      <thead>
        <tr>
          <th>{t('inventory.itemName')}</th>
          <th>{t('inventory.quantity')}</th>
          <th>{t('inventory.price')}</th>
          <th>{t('inventory.supplier')}</th>
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.id}>
            <td className="font-semibold">{item.name}</td>
            <td>{item.current_quantity}</td>
            <td>${item.unit_price}</td>
            <td>{item.supplier}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
} 