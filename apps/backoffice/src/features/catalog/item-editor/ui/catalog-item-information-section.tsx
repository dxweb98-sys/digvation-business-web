import { DInput, DSelect } from '@digvation/ui';

import type { CatalogItemImage, Item } from '../../api/catalog-api';
import { useCatalogLocalization } from '../../localization/use-catalog-localization';
import { CatalogPanel } from '../../ui/catalog-shared';
import { catalogItemStatusHint } from '../model/catalog-item-status-hint';
import type { useCatalogItemEditor } from '../model/use-catalog-item-editor';
import { CatalogItemImageField } from './catalog-item-image-field';

type CatalogItemEditor = ReturnType<typeof useCatalogItemEditor>;

export function CatalogItemInformationSection({
  editor,
  fresh,
  storedLifecycle,
  canSellProducts,
  canManageImage,
  existingImage,
}: {
  editor: CatalogItemEditor;
  fresh: boolean;
  /** Lifecycle saved in Runtime; Draft is offered only while the item is still a Draft. */
  storedLifecycle: Item['lifecycle'] | undefined;
  canSellProducts: boolean;
  canManageImage: boolean;
  existingImage: CatalogItemImage | null | undefined;
}) {
  const { copy } = useCatalogLocalization();
  const { code, name, lifecycle, type, directlySellable } = editor.form;
  const { file, removeRequested } = editor.image;
  const { saving } = editor.ui;
  const { setFormField, selectImage, requestImageRemoval } = editor.actions;
  const draftAllowed = fresh || storedLifecycle === 'DRAFT';

  return (
    <CatalogPanel className="p-5" ariaLabel={copy('Item information')}>
      <div
        className={
          canManageImage
            ? 'grid gap-5 md:grid-cols-[7rem_minmax(0,1fr)] md:items-start'
            : 'grid gap-5'
        }
      >
        {canManageImage ? (
          <CatalogItemImageField
            itemName={name}
            existingImage={existingImage}
            selectedFile={file}
            removeRequested={removeRequested}
            disabled={saving}
            onFileChange={selectImage}
            onRemove={requestImageRemoval}
          />
        ) : null}

        <div className="min-w-0 space-y-3">
          <DInput
            label={copy('Item name')}
            value={name}
            onChange={(value) => setFormField('name', value)}
            placeholder={copy('For example: Haircut')}
          />

          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
            <DInput
              label={copy('Item code')}
              value={code}
              onChange={(value) => setFormField('code', value)}
              disabled={!fresh}
              hint={fresh ? copy('Leave empty for an automatic code.') : copy('Locked')}
            />

            <DSelect
              label={copy('Status')}
              value={lifecycle}
              onChange={(value) => setFormField('lifecycle', value as Item['lifecycle'])}
              hint={copy(
                catalogItemStatusHint({ lifecycle, type, directlySellable, canSellProducts }),
              )}
              options={[
                ...(draftAllowed ? [{ label: copy('Draft'), value: 'DRAFT' }] : []),
                { label: copy('Active'), value: 'ACTIVE' },
                { label: copy('Inactive'), value: 'INACTIVE' },
              ]}
            />
          </div>
        </div>
      </div>
    </CatalogPanel>
  );
}
