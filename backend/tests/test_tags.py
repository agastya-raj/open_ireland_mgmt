import pytest


class TestTagCRUD:
    def test_create_tag(self, authenticated_admin_client, test_admin):
        response = authenticated_admin_client.post(
            "/api/tags",
            json={"name": "optical", "description": "Optical networking equipment", "color": "#FF5733"},
        )
        assert response.status_code == 201
        data = response.json()
        assert data["name"] == "optical"
        assert data["description"] == "Optical networking equipment"
        assert data["color"] == "#FF5733"
        assert "id" in data

    def test_create_tag_requires_admin(self, authenticated_client, test_user):
        response = authenticated_client.post(
            "/api/tags",
            json={"name": "rogue"},
        )
        assert response.status_code == 403

    def test_create_tag_unauthenticated(self, client):
        response = client.post(
            "/api/tags",
            json={"name": "rogue"},
        )
        assert response.status_code == 401

    def test_create_duplicate_tag(self, authenticated_admin_client, test_admin, db_session):
        from backend.models.tag import Tag

        tag = Tag(name="duplicate-test")
        db_session.add(tag)
        db_session.commit()

        response = authenticated_admin_client.post(
            "/api/tags",
            json={"name": "duplicate-test"},
        )
        assert response.status_code == 409

    def test_list_tags(self, authenticated_client, test_user, db_session):
        from backend.models.tag import Tag

        tag = Tag(name="listed-tag", color="#000")
        db_session.add(tag)
        db_session.commit()

        response = authenticated_client.get("/api/tags")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 1

    def test_list_tags_unauthenticated(self, client):
        response = client.get("/api/tags")
        assert response.status_code == 401

    def test_get_tag(self, authenticated_client, test_user, db_session):
        from backend.models.tag import Tag

        tag = Tag(name="get-test-tag")
        db_session.add(tag)
        db_session.commit()
        db_session.refresh(tag)

        response = authenticated_client.get(f"/api/tags/{tag.id}")
        assert response.status_code == 200
        data = response.json()
        assert data["id"] == tag.id
        assert data["name"] == "get-test-tag"

    def test_get_tag_not_found(self, authenticated_client, test_user):
        response = authenticated_client.get("/api/tags/9999")
        assert response.status_code == 404

    def test_update_tag(self, authenticated_admin_client, test_admin, db_session):
        from backend.models.tag import Tag

        tag = Tag(name="update-me", color="#111")
        db_session.add(tag)
        db_session.commit()
        db_session.refresh(tag)

        response = authenticated_admin_client.put(
            f"/api/tags/{tag.id}",
            json={"name": "updated-tag", "color": "#222"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "updated-tag"
        assert data["color"] == "#222"

    def test_update_tag_partial(self, authenticated_admin_client, test_admin, db_session):
        from backend.models.tag import Tag

        tag = Tag(name="partial-update", description="orig")
        db_session.add(tag)
        db_session.commit()
        db_session.refresh(tag)

        response = authenticated_admin_client.put(
            f"/api/tags/{tag.id}",
            json={"description": "new description"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "partial-update"
        assert data["description"] == "new description"

    def test_update_tag_requires_admin(self, authenticated_client, test_user, db_session):
        from backend.models.tag import Tag

        tag = Tag(name="no-update")
        db_session.add(tag)
        db_session.commit()
        db_session.refresh(tag)

        response = authenticated_client.put(
            f"/api/tags/{tag.id}",
            json={"name": "hacked"},
        )
        assert response.status_code == 403

    def test_update_tag_not_found(self, authenticated_admin_client, test_admin):
        response = authenticated_admin_client.put(
            "/api/tags/9999",
            json={"name": "Ghost"},
        )
        assert response.status_code == 404

    def test_delete_tag(self, authenticated_admin_client, test_admin, db_session):
        from backend.models.tag import Tag

        tag = Tag(name="to-delete")
        db_session.add(tag)
        db_session.commit()
        db_session.refresh(tag)

        response = authenticated_admin_client.delete(f"/api/tags/{tag.id}")
        assert response.status_code == 204

        response = authenticated_admin_client.get(f"/api/tags/{tag.id}")
        assert response.status_code == 404

    def test_delete_tag_requires_admin(self, authenticated_client, test_user, db_session):
        from backend.models.tag import Tag

        tag = Tag(name="no-delete")
        db_session.add(tag)
        db_session.commit()
        db_session.refresh(tag)

        response = authenticated_client.delete(f"/api/tags/{tag.id}")
        assert response.status_code == 403

    def test_delete_tag_not_found(self, authenticated_admin_client, test_admin):
        response = authenticated_admin_client.delete("/api/tags/9999")
        assert response.status_code == 404
