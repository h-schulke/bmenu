export const onRequestGet: PagesFunction<{ DB: D1Database }> = async (context) => {
  try {
    const { results } = await context.env.DB
      .prepare('SELECT * FROM menu_items ORDER BY id')
      .all();

    return Response.json({
      success: true,
      menu: results
    });
  } catch (error) {
    return Response.json(
      { success: false, error: 'Failed to load menu' },
      { status: 500 }
    );
  }
};
