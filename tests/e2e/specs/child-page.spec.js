/**
 * E2E coverage for the Page block: typing `/page` in a page creates a child
 * page, leaves a mention of it where the block was, and opens it.
 */

const { test, expect } = require( '@wordpress/e2e-test-utils-playwright' );

async function deleteIfCreated( requestUtils, id ) {
	if ( ! id ) {
		return;
	}
	try {
		await requestUtils.rest( {
			method: 'DELETE',
			path: `/wp/v2/crtxt_documents/${ id }`,
			params: { force: true },
		} );
	} catch {
		// Best-effort cleanup; the record may already be gone.
	}
}

async function waitForDocument( page, postId ) {
	await page.waitForFunction(
		( id ) =>
			window.wp?.data?.select( 'core/editor' )?.getCurrentPostId?.() ===
			id,
		postId,
		{ timeout: 15_000 }
	);
	await page.waitForFunction(
		() => ! document.documentElement.dataset.cortextViewTransition
	);
}

async function openDocument( { admin, page }, postId ) {
	await admin.visitAdminPage( 'admin.php', `page=cortext&p=/${ postId }` );
	await waitForDocument( page, postId );
}

test.describe( 'Page block', () => {
	test( 'creates a child page, links to it, and opens it', async ( {
		admin,
		editor,
		page,
		requestUtils,
	} ) => {
		let parent;
		let childId;
		try {
			parent = await requestUtils.rest( {
				method: 'POST',
				path: '/wp/v2/crtxt_documents',
				data: {
					title: 'E2E Child Page Parent',
					status: 'private',
					content: '',
				},
			} );
			await openDocument( { admin, page }, parent.id );

			await editor.canvas
				.locator( '[data-type="core/paragraph"]' )
				.last()
				.click();
			await page.keyboard.type( '/page' );
			await expect(
				editor.canvas.getByRole( 'option', {
					name: 'Page',
					exact: true,
				} )
			).toBeVisible();
			await page.keyboard.press( 'Enter' );

			// The new page opens with its title ready to type into.
			await page.waitForFunction(
				( id ) => {
					const current = window.wp?.data
						?.select( 'core/editor' )
						?.getCurrentPostId?.();
					return current && current !== id;
				},
				parent.id,
				{ timeout: 15_000 }
			);
			childId = await page.evaluate( () =>
				window.wp.data.select( 'core/editor' ).getCurrentPostId()
			);
			const child = await requestUtils.rest( {
				path: `/wp/v2/crtxt_documents/${ childId }`,
				params: { context: 'edit' },
			} );
			expect( child.parent ).toBe( parent.id );

			await waitForDocument( page, childId );
			await expect(
				editor.canvas.locator( '[data-type="core/post-title"]' )
			).toBeFocused();
			await page.keyboard.type( 'Meeting notes' );
			await expect(
				editor.canvas.locator( '[data-type="core/post-title"]' )
			).toHaveText( 'Meeting notes' );

			// The parent kept a mention of the child.
			await expect
				.poll( async () => {
					const saved = await requestUtils.rest( {
						path: `/wp/v2/crtxt_documents/${ parent.id }`,
						params: { context: 'edit' },
					} );
					return saved.content.raw;
				} )
				.toContain( `data-crtxt-mention="${ childId }"` );

			// Back on the parent, the link shows the child's new title.
			await expect
				.poll( async () => {
					const saved = await requestUtils.rest( {
						path: `/wp/v2/crtxt_documents/${ childId }`,
						params: { context: 'edit' },
					} );
					return saved.title.raw;
				} )
				.toBe( 'Meeting notes' );
			await openDocument( { admin, page }, parent.id );
			await expect(
				editor.canvas.locator( `a[data-crtxt-mention="${ childId }"]` )
			).toContainText( 'Meeting notes' );
		} finally {
			await deleteIfCreated( requestUtils, childId );
			await deleteIfCreated( requestUtils, parent?.id );
		}
	} );

	test( 'is not offered in a collection row', async ( {
		admin,
		editor,
		page,
		requestUtils,
	} ) => {
		let collection;
		let row;
		try {
			collection = await requestUtils.rest( {
				method: 'POST',
				path: '/wp/v2/crtxt_documents',
				data: {
					title: 'E2E Child Page Collection',
					status: 'private',
					cortext_collection: true,
				},
			} );
			row = await requestUtils.rest( {
				method: 'POST',
				path: '/wp/v2/crtxt_documents',
				data: {
					title: 'E2E Child Page Row',
					status: 'private',
					cortext_trait: collection.id,
				},
			} );
			await openDocument( { admin, page }, row.id );

			// Rows can't have child pages, so the slash menu leaves Page out.
			await editor.canvas
				.locator( '[data-type="core/paragraph"]' )
				.last()
				.click();
			await page.keyboard.type( '/call' );
			await expect(
				editor.canvas.getByRole( 'option', { name: 'Callout' } ).first()
			).toBeVisible();
			for ( let i = 0; i < 4; i++ ) {
				await page.keyboard.press( 'Backspace' );
			}
			await page.keyboard.type( 'page' );
			await expect(
				editor.canvas.getByRole( 'option', {
					name: 'Page',
					exact: true,
				} )
			).toHaveCount( 0 );
		} finally {
			await deleteIfCreated( requestUtils, row?.id );
			await deleteIfCreated( requestUtils, collection?.id );
		}
	} );
} );
