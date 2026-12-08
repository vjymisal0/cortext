import { registerBlockType } from '@wordpress/blocks';
import { page } from '@wordpress/icons';

import metadata from './block.json';
import { deferredEdit } from '../deferredEdit';

// The block only lives until its page exists: the edit creates a child page,
// swaps itself for a paragraph that mentions it, and opens it. Nothing of the
// block itself reaches post_content.
registerBlockType( metadata.name, {
	...metadata,
	icon: page,
	edit: deferredEdit( metadata.name ),
	save: () => null,
} );
