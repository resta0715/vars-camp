GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.seminars,
  public.bookings,
  public.categories,
  public.subscriptions,
  public.instructor_availability,
  public.instructor_holds,
  public.view_history
TO service_role;
