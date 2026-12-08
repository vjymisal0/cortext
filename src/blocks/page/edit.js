import { __ } from '@wordpress/i18n';
import { createBlock } from '@wordpress/blocks';
import {
	useBlockProps,
	store as blockEditorStore,
} from '@wordpress/block-editor';
import { Notice, Spinner } from '@wordpress/components';
import { useDispatch, useSelect } from '@wordpress/data';
import { useEffect, useRef, useState } from '@wordpress/element';
import { store as editorStore } from '@wordpress/editor';
import { useNavigate } from '@tanstack/react-router';

import { useCreateDocument } from '../../documents/actions';
import { documentUri } from '../../documents/uri';
import { getMentionHtml } from '../../components/mention/options';
import { useSurfaceFocusIntent } from '../../components/SurfaceFocusContext';

export default function PageEdit( { clientId } ) {
	const blockProps = useBlockProps();
	const parentId = useSelect(
		( select ) => select( editorStore ).getCurrentPostId(),
		[]
	);
	const create = useCreateDocument();
	const { replaceBlocks, __unstableMarkNextChangeAsNotPersistent } =
		useDispatch( blockEditorStore );
	const navigate = useNavigate();
	const { requestForDocument } = useSurfaceFocusIntent();
	const [ error, setError ] = useState( '' );
	const startedRef = useRef( false );

	useEffect( () => {
		if ( startedRef.current ) {
			return;
		}
		startedRef.current = true;

		create( { parent: parentId } )
			.then( ( created ) => {
				// Fold the swap into the insert's undo step. Undo then removes
				// the link instead of bringing this block back, which would
				// create another page.
				__unstableMarkNextChangeAsNotPersistent();
				replaceBlocks(
					clientId,
					createBlock( 'core/paragraph', {
						content: getMentionHtml( {
							id: created.id,
							title: '',
							url: created.link,
						} ),
					} )
				);
				// Canvas saves this page before it switches to the new one, so
				// the link is kept. The new page opens with its title focused.
				requestForDocument( created.id );
				navigate( {
					to: '/$',
					params: { _splat: documentUri( created ) },
				} );
			} )
			.catch( () => {
				setError( __( "Couldn't create the page.", 'cortext' ) );
			} );
	}, [
		clientId,
		create,
		navigate,
		parentId,
		replaceBlocks,
		requestForDocument,
		__unstableMarkNextChangeAsNotPersistent,
	] );

	return (
		<div { ...blockProps }>
			{ error ? (
				<Notice status="error" isDismissible={ false }>
					{ error }
				</Notice>
			) : (
				<p>
					<Spinner /> { __( 'Creating page…', 'cortext' ) }
				</p>
			) }
		</div>
	);
}
