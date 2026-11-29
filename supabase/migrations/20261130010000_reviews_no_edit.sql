-- Customers can't edit or delete a review once it is sent (one review per product, final).
-- Admins still approve / reject, mark "Verified buyer" and delete reviews from the admin.

drop policy if exists "Customers edit their reviews" on public.reviews;
drop policy if exists "Customers delete their reviews" on public.reviews;

-- Only status / is_verified can change, and only admins have an UPDATE policy left.
-- (DELETE stays granted for the admin's "Delete"; RLS lets only admins use it.)
revoke update on public.reviews from authenticated;
grant update (status, is_verified) on public.reviews to authenticated;
