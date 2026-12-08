import { render, screen, waitFor } from '@testing-library/react';

const mockCreate = jest.fn();
const mockReplaceBlocks = jest.fn();
const mockMarkNotPersistent = jest.fn();
const mockNavigate = jest.fn();
const mockRequestForDocument = jest.fn();

jest.mock( '@wordpress/block-editor', () => ( {
	__esModule: true,
	store: 'core/block-editor',
	useBlockProps: () => ( { className: 'wp-block-cortext-page' } ),
} ) );

jest.mock( '@wordpress/blocks', () => ( {
	createBlock: ( name, attributes ) => ( { name, attributes } ),
} ) );

jest.mock( '@wordpress/components', () => ( {
	__esModule: true,
	Notice: ( { children } ) => <div role="alert">{ children }</div>,
	Spinner: () => null,
} ) );

jest.mock( '@wordpress/data', () => ( {
	useDispatch: () => ( {
		replaceBlocks: mockReplaceBlocks,
		__unstableMarkNextChangeAsNotPersistent: mockMarkNotPersistent,
	} ),
	useSelect: ( selector ) =>
		selector( () => ( { getCurrentPostId: () => 7 } ) ),
} ) );

jest.mock( '@wordpress/editor', () => ( { store: 'core/editor' } ) );

jest.mock( '@tanstack/react-router', () => ( {
	useNavigate: () => mockNavigate,
} ) );

jest.mock( '../../../src/documents/actions', () => ( {
	useCreateDocument: () => mockCreate,
} ) );

jest.mock( '../../../src/documents/uri', () => ( {
	documentUri: ( record ) => `untitled-${ record.id }`,
} ) );

jest.mock( '../../../src/components/mention/options', () => ( {
	getMentionHtml: ( { id, url } ) =>
		`<a class="cortext-mention" data-crtxt-mention="${ id }" href="${ url }">(untitled)</a> `,
} ) );

jest.mock( '../../../src/components/SurfaceFocusContext', () => ( {
	useSurfaceFocusIntent: () => ( {
		requestForDocument: mockRequestForDocument,
	} ),
} ) );

import PageEdit from '../../../src/blocks/page/edit';

beforeEach( () => {
	jest.clearAllMocks();
} );

describe( 'PageEdit', () => {
	it( 'creates a child page, links to it, and opens it', async () => {
		mockCreate.mockResolvedValue( { id: 42, link: '/?p=42', parent: 7 } );

		const { rerender } = render( <PageEdit clientId="block-1" /> );
		rerender( <PageEdit clientId="block-1" /> );

		await waitFor( () => expect( mockNavigate ).toHaveBeenCalled() );

		expect( mockCreate ).toHaveBeenCalledTimes( 1 );
		expect( mockCreate ).toHaveBeenCalledWith( { parent: 7 } );
		expect( mockMarkNotPersistent ).toHaveBeenCalledTimes( 1 );
		expect( mockReplaceBlocks ).toHaveBeenCalledWith( 'block-1', {
			name: 'core/paragraph',
			attributes: {
				content:
					'<a class="cortext-mention" data-crtxt-mention="42" href="/?p=42">(untitled)</a> ',
			},
		} );
		expect( mockRequestForDocument ).toHaveBeenCalledWith( 42 );
		expect( mockNavigate ).toHaveBeenCalledWith( {
			to: '/$',
			params: { _splat: 'untitled-42' },
		} );
	} );

	it( 'stays put and says so when the page cannot be created', async () => {
		mockCreate.mockRejectedValue( new Error( 'Nope' ) );

		render( <PageEdit clientId="block-1" /> );

		expect(
			await screen.findByText( "Couldn't create the page." )
		).toBeInTheDocument();
		expect( mockReplaceBlocks ).not.toHaveBeenCalled();
		expect( mockNavigate ).not.toHaveBeenCalled();
		expect( mockRequestForDocument ).not.toHaveBeenCalled();
	} );
} );
