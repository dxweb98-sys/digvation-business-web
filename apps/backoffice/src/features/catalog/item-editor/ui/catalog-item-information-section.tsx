import { DInput, DSelect, DTextarea } from '@digvation/ui';

import type { CatalogItemImage, Category, Item } from '../../api/catalog-api';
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
  canManageProducts,
  canSellServices,
  categoryOptions,
  canManageImage,
  existingImage,
}: {
  editor: CatalogItemEditor;
  fresh: boolean;
  /** Lifecycle saved in Runtime; Draft is offered only while the item is still a Draft. */
  storedLifecycle: Item['lifecycle'] | undefined;
  canSellProducts: boolean;
  canManageProducts: boolean;
  canSellServices: boolean;
  categoryOptions: Category[];
  canManageImage: boolean;
  existingImage: CatalogItemImage | null | undefined;
}) {
  const { copy } = useCatalogLocalization();
  const { code, name, lifecycle, type, directlySellable, categoryId, description } = editor.form;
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
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
            <DInput
              label={copy('Item code')}
              value={code}
              onChange={(value) => setFormField('code', value)}
              disabled={!fresh}
              placeholder={copy('For example: PRD-001')}
              hint={fresh ? copy('Leave empty for an automatic code.') : copy('Locked')}
            />
            <DInput
              label={copy('Item name')}
              value={name}
              onChange={(value) => setFormField('name', value)}
              placeholder={copy(
                type === 'SERVICE' ? 'For example: Haircut' : 'For example: Shampoo 250 ml',
              )}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <DSelect
              label={copy('Type')}
              value={type}
              onChange={(value) => setFormField('type', value as Item['type'])}
              disabled={!fresh}
              options={[
                {
                  label: canManageProducts ? copy('Product') : copy('Product (service material)'),
                  value: 'PRODUCT',
                },
                ...(canSellServices ? [{ label: copy('Service'), value: 'SERVICE' }] : []),
              ]}
            />
            <DSelect
              label={copy('Category')}
              value={categoryId}
              onChange={(value) => setFormField('categoryId', value as string | null)}
              clearable
              placeholder={copy('Select category')}
              options={categoryOptions.map((category) => ({
                label:
                  category.status === 'ACTIVE'
                    ? category.name
                    : `${category.name} · ${copy('Inactive')}`,
                value: category.id,
              }))}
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

          <DTextarea
            label={copy('Description')}
            value={description}
            onChange={(value) => setFormField('description', value)}
            placeholder={copy('Item description (optional)')}
            className="min-h-20"
          />
        </div>
      </div>
    </CatalogPanel>
  );
}
