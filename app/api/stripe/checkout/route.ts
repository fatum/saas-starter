import { NextRequest, NextResponse } from 'next/server';
import { stripe } from '@/lib/payments/stripe';
import { getUser } from '@/lib/db/queries';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const sessionId = searchParams.get('session_id');

  if (!sessionId) {
    return NextResponse.redirect(new URL('/pricing', request.url));
  }

  // This route is hit in the browser after checkout, so it must only
  // proceed for the authenticated user who initiated the checkout.
  const user = await getUser();
  if (!user) {
    return NextResponse.redirect(new URL('/sign-in', request.url));
  }

  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    const userId = session.client_reference_id;
    if (!userId) {
      throw new Error("No user ID found in session's client_reference_id.");
    }

    // The checkout session must belong to the currently authenticated user.
    if (Number(userId) !== user.id) {
      throw new Error('Checkout session does not belong to the current user.');
    }

    // Subscription state changes (customer id, subscription id, plan, status)
    // are applied by the webhook (checkout.session.completed), not here.
    return NextResponse.redirect(new URL('/dashboard', request.url));
  } catch (error) {
    console.error('Error handling successful checkout:', error);
    return NextResponse.redirect(new URL('/error', request.url));
  }
}
